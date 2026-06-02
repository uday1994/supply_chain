from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from datetime import datetime, date
import csv
import io
from database import SessionLocal
from models import Inventory, PurchaseOrder, OutboundOrder
from services.inventory_service import _dos, _classify

router = APIRouter(prefix="/api/upload", tags=["upload"])

# ── Date helpers ──────────────────────────────────────────────────────────────
_DATE_FMTS = ["%b %d %Y", "%b %d, %Y", "%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y"]

def _parse_date(s: str) -> date | None:
    s = s.strip()
    for fmt in _DATE_FMTS:
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None

TODAY = date.today()


def _compute_po_fields(eta_str: str) -> tuple[str, str]:
    """Derive status and risk_level from ETA vs today.

    Status timeline:
      Ordered (>30d) → Pending (11-30d) → Shipped (6-10d)
      → In Transit (3-5d) → Arriving Soon (1-2d) → Delayed (overdue)

    Risk:
      Overdue         → Late
      Within 10 days  → Medium
      Beyond 10 days  → Low
    """
    eta = _parse_date(eta_str)
    if not eta:
        return "Pending", "Low"

    days_until = (eta - TODAY).days  # negative = overdue

    # Status
    if days_until < 0:
        status = "Delayed"
    elif days_until <= 2:
        status = "Arriving Soon"
    elif days_until <= 5:
        status = "In Transit"
    elif days_until <= 10:
        status = "Shipped"
    elif days_until <= 30:
        status = "Pending"
    else:
        status = "Ordered"

    # Risk
    if days_until < 0:
        risk_level = "High"
    elif days_until <= 10:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    return status, risk_level


def _compute_outbound_fields(ship_date_str: str) -> tuple[str, str]:
    """Derive status and dispatch_risk from expected_ship_date vs today.

    Status timeline:
      Scheduled (>10d) → Processing (6-10d) → Packing (3-5d)
      → Ready for Pickup (1-2d) → Delayed (overdue)
      Shipped = manually fulfilled

    Dispatch risk:
      Overdue        → High
      Within 10 days → Medium
      Beyond 10 days → Low
    """
    ship_date = _parse_date(ship_date_str)
    if not ship_date:
        return "Processing", "Medium"

    days_until = (ship_date - TODAY).days

    if days_until < 0:
        status = "Delayed"
    elif days_until <= 2:
        status = "Ready for Pickup"
    elif days_until <= 5:
        status = "Packing"
    elif days_until <= 10:
        status = "Processing"
    else:
        status = "Scheduled"

    if days_until < 0:
        dispatch_risk = "High"
    elif days_until <= 10:
        dispatch_risk = "Medium"
    else:
        dispatch_risk = "Low"

    return status, dispatch_risk


SAMPLE_CSVS = {
    "inventory": (
        "sku,product_name,location,stock_qty,daily_demand,reorder_point\n"
        "SRV-DL380,ProLiant DL380 Gen11,Chennai,6,2,10\n"
        "RAM-DDR4-64,DDR4 64GB RAM Kit,Mumbai,20,6,30\n"
        "GPU-A100-80G,A100 80GB GPU Module,Bangalore,2,1,5\n"
        "CPU-XEON-6348,Xeon Gold 6348 CPU,Delhi,8,2,12\n"
    ),
    "purchase_orders": (
        "po_number,supplier,material,eta\n"
        "PO-20101,HPE India,SRV-DL380 Gen11,May 22 2026\n"
        "PO-20102,NVIDIA Distributor,GPU-A100-80G,May 26 2026\n"
        "PO-20103,Samsung Electronics,RAM-DDR4-64,May 18 2026\n"
        "PO-20104,Intel Authorized,CPU-XEON-6348,May 30 2026\n"
    ),
    "outbound_orders": (
        "order_number,customer,material,expected_ship_date\n"
        "ORD-8001,HDFC Bank Data Center,SRV-DL380 Gen11,May 14 2026\n"
        "ORD-8002,Infosys Campus Pune,RAM-DDR4-64,May 20 2026\n"
        "ORD-8003,IISc Research Lab,GPU-A100-80G,May 12 2026\n"
        "ORD-8004,TCS Hyderabad,CPU-XEON-6348,May 25 2026\n"
    ),
}


@router.get("/sample/{file_type}")
def download_sample(file_type: str):
    if file_type not in SAMPLE_CSVS:
        raise HTTPException(status_code=404, detail=f"No sample for '{file_type}'")
    return StreamingResponse(
        io.StringIO(SAMPLE_CSVS[file_type]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=sample_{file_type}.csv"},
    )


@router.post("/data")
async def upload_data(
    inventory: UploadFile = File(None),
    purchase_orders: UploadFile = File(None),
    outbound_orders: UploadFile = File(None),
):
    db = SessionLocal()
    results = {}

    try:
        if inventory and inventory.filename:
            content = await inventory.read()
            reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
            rows = []
            for row in reader:
                rows.append({
                    "sku": row["sku"].strip(),
                    "product_name": row.get("product_name", "").strip(),
                    "location": row["location"].strip(),
                    "stock_qty": float(row["stock_qty"]),
                    "daily_demand": float(row["daily_demand"]),
                    "reorder_point": float(row["reorder_point"]),
                })
            db.query(Inventory).delete()
            if rows:
                db.bulk_insert_mappings(Inventory, rows)
            db.commit()
            results["inventory"] = f"{len(rows)} rows loaded"

        if purchase_orders and purchase_orders.filename:
            content = await purchase_orders.read()
            reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
            rows = []
            for row in reader:
                eta = row["eta"].strip()
                status, risk_level = _compute_po_fields(eta)
                rows.append({
                    "po_number": row["po_number"].strip(),
                    "supplier": row["supplier"].strip(),
                    "material": row["material"].strip(),
                    "status": status,
                    "eta": eta,
                    "original_eta": eta,
                    "risk_level": risk_level,
                })
            db.query(PurchaseOrder).delete()
            if rows:
                db.bulk_insert_mappings(PurchaseOrder, rows)
            db.commit()
            results["purchase_orders"] = f"{len(rows)} rows loaded"

        if outbound_orders and outbound_orders.filename:
            content = await outbound_orders.read()
            reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
            rows = []
            for row in reader:
                material = row["material"].strip()
                ship_date = row.get("expected_ship_date", "").strip()
                status, dispatch_risk = _compute_outbound_fields(ship_date)
                rows.append({
                    "order_number": row["order_number"].strip(),
                    "customer": row["customer"].strip(),
                    "material": material,
                    "status": status,
                    "dispatch_risk": dispatch_risk,
                    "expected_ship_date": ship_date,
                })
            db.query(OutboundOrder).delete()
            if rows:
                db.bulk_insert_mappings(OutboundOrder, rows)
            db.commit()
            results["outbound_orders"] = f"{len(rows)} rows loaded"

        if not results:
            raise HTTPException(status_code=400, detail="No valid files provided.")

        return {"success": True, "results": results}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Parse error: {str(e)}")
    finally:
        db.close()
