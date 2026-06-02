from database import SessionLocal
from models import PurchaseOrder, OutboundOrder


def check_supply_delays() -> dict:
    """
    Identify late / delayed inbound POs and high-risk outbound orders.
    Called by the Supervisor Agent as a tool.
    """
    db = SessionLocal()
    try:
        pos = db.query(PurchaseOrder).all()
        outbound = db.query(OutboundOrder).all()

        # Impact chain: for each delayed PO, which outbound orders share the same material?
        outbound_by_material: dict[str, list] = {}
        for o in outbound:
            key = o.material.upper().replace("-", "").replace(" ", "")
            outbound_by_material.setdefault(key, []).append(o)

        delayed_po = []
        for p in pos:
            if not (p.risk_level == "High" or p.status == "Delayed"):
                continue
            mat_key = p.material.upper().replace("-", "").replace(" ", "")
            affected = [
                {"order_number": o.order_number, "customer": o.customer}
                for o in outbound_by_material.get(mat_key, [])
            ]
            delayed_po.append({
                "po_number": p.po_number,
                "supplier": p.supplier,
                "material": p.material,
                "status": p.status,
                "eta": p.eta,
                "original_eta": p.original_eta,
                "risk_level": p.risk_level,
                "order_date": p.order_date or "",
                "inbound_cost": p.inbound_cost or 0.0,
                "delivery_site": p.delivery_site or "",
                "affected_outbound": affected,
                "affected_count": len(affected),
            })

        risky_outbound = [
            {
                "order_number": o.order_number,
                "customer": o.customer,
                "material": o.material,
                "status": o.status,
                "dispatch_risk": o.dispatch_risk,
                "expected_ship_date": o.expected_ship_date or "",
                "order_date": o.order_date or "",
                "outbound_cost": o.outbound_cost or 0.0,
                "source_site": o.source_site or "",
            }
            for o in outbound
            if o.dispatch_risk == "High"
        ]

        all_po = [
            {
                "po_number": p.po_number,
                "supplier": p.supplier,
                "material": p.material,
                "status": p.status,
                "eta": p.eta,
                "original_eta": p.original_eta,
                "risk_level": p.risk_level,
                "order_date": p.order_date or "",
                "inbound_cost": p.inbound_cost or 0.0,
                "delivery_site": p.delivery_site or "",
            }
            for p in pos
        ]

        all_outbound = [
            {
                "order_number": o.order_number,
                "customer": o.customer,
                "material": o.material,
                "status": o.status,
                "dispatch_risk": o.dispatch_risk,
                "expected_ship_date": o.expected_ship_date or "",
                "order_date": o.order_date or "",
                "outbound_cost": o.outbound_cost or 0.0,
                "source_site": o.source_site or "",
            }
            for o in outbound
        ]

        late_count = sum(1 for p in pos if p.risk_level == "High")
        critical_delay_count = sum(
            1 for p in pos if p.risk_level == "High" and p.status == "Delayed"
        )

        return {
            "total_inbound_orders": len(pos),
            "inbound_delay_count": len(delayed_po),
            "late_inbound_count": late_count,
            "critical_delay_count": critical_delay_count,
            "delayed_pos": delayed_po,
            "risky_outbound": risky_outbound,
            "all_inbound": all_po,
            "all_outbound": all_outbound,
        }
    finally:
        db.close()
