from datetime import datetime
from database import SessionLocal
from models import Action, Inventory, PurchaseOrder, OutboundOrder
from services.inventory_service import _dos, _classify


def get_recommendations() -> dict:
    """
    Dynamically compute a prioritized action list from inventory, inbound POs,
    and outbound orders. Each action carries a 'source' field for tab routing.
    Approved actions (stored as fingerprints) are excluded.
    """
    db = SessionLocal()
    try:
        approved = {
            (a.sku, a.location, a.issue)
            for a in db.query(Action).filter(Action.status == "approved").all()
        }

        priority_order = {"High": 0, "Medium": 1, "Low": 2}
        actions = []
        today = datetime.today()

        # ── INVENTORY ACTIONS ──────────────────────────────────────────────
        items = db.query(Inventory).all()
        for item in items:
            dos = _dos(item.stock_qty, item.daily_demand)
            risk = _classify(dos, item.reorder_point, item.stock_qty)

            if risk == "critical":
                days = int(dos)
                issue = f"Stockout in {days} day{'s' if days != 1 else ''}" if dos > 0 else "Already stocked out"
                impact = f"{int(item.daily_demand * 3)} units at risk"
                suggested = "Transfer stock"
                action_steps = (
                    "1. Check all other sites for available stock of this SKU.\n"
                    "2. If a viable source site is found \u2192 initiate inter-site transfer.\n"
                    "3. If no stock available at other sites \u2192 raise emergency PO and notify Stock Inventory Manager."
                )
                notify = "Stock Inventory Manager (if no viable transfer source)"
                priority = "High"
                status = "overdue" if dos <= 2 else "pending"
            elif risk == "low_stock":
                issue = f"Low stock — {int(dos)} days supply"
                impact = "Reorder threshold breached"
                suggested = "Raise PO"
                action_steps = (
                    "Request a new order from the supplier for this SKU. "
                    "Notify Stock Inventory Manager of the replenishment request."
                )
                notify = "Stock Inventory Manager"
                priority = "Medium"
                status = "pending"
            elif risk == "excess":
                issue = f"Excess inventory — {int(dos)} days supply"
                impact = "High holding cost"
                suggested = "Reallocate"
                action_steps = "Identify a site with a shortage of this SKU and initiate a reallocation transfer."
                notify = ""
                priority = "Low"
                status = "pending"
            else:
                continue

            if (item.sku, item.location, issue) in approved:
                continue

            actions.append({
                "id": 0,
                "source": "inventory",
                "priority": priority,
                "sku": item.sku,
                "product_name": item.product_name or "",
                "location": item.location,
                "issue": issue,
                "impact": impact,
                "suggested": suggested,
                "action_steps": action_steps,
                "notify": notify,
                "status": status,
            })

        # ── INBOUND (PO) ACTIONS ───────────────────────────────────────────
        pos = db.query(PurchaseOrder).all()
        for po in pos:
            is_late = po.risk_level == "High" or po.status == "Delayed"
            is_medium = po.risk_level == "Medium" and not is_late
            if not (is_late or is_medium):
                continue

            if is_late:
                issue = f"PO delayed — ETA {po.eta}"
                impact = f"Supply gap risk for {po.material}"
                priority = "High"
                status = "overdue"
                # Compute days overdue from ETA
                days_overdue = 0
                if po.eta:
                    try:
                        eta_dt = datetime.strptime(po.eta, "%b %d %Y")
                        days_overdue = max(0, (today - eta_dt).days)
                    except Exception:
                        pass
                if days_overdue < 2:
                    suggested = "Expedite PO"
                    action_steps = (
                        f"PO is {days_overdue} day(s) overdue — within 2-day threshold. "
                        f"Send notification to supplier and Logistics Coordinator to expedite shipment."
                    )
                    notify = "Supplier + Logistics Coordinator"
                else:
                    suggested = "Source alternate supplier"
                    action_steps = (
                        f"PO is {days_overdue} day(s) overdue. "
                        f"Ask the Logistics Coordinator to identify and qualify an alternative "
                        f"supplier for {po.material}."
                    )
                    notify = "Logistics Coordinator"
            else:
                issue = f"PO at risk — ETA {po.eta}"
                impact = f"Potential delay for {po.material}"
                suggested = "Confirm delivery with supplier"
                action_steps = f"Confirm expected delivery date with {po.supplier} and monitor for updates."
                notify = ""
                priority = "Medium"
                status = "pending"

            if (po.po_number, po.supplier, issue) in approved:
                continue

            actions.append({
                "id": 0,
                "source": "inbound",
                "priority": priority,
                "sku": po.po_number,       # fingerprint ref
                "product_name": po.material,
                "location": po.supplier,   # fingerprint ref
                "po_number": po.po_number,
                "supplier": po.supplier,
                "material": po.material,
                "issue": issue,
                "impact": impact,
                "suggested": suggested,
                "action_steps": action_steps,
                "notify": notify,
                "status": status,
            })

        # ── OUTBOUND ACTIONS ───────────────────────────────────────────────
        outbound_orders = db.query(OutboundOrder).all()
        for order in outbound_orders:
            if order.dispatch_risk not in ("High", "Medium"):
                continue

            is_overdue = False
            if order.expected_ship_date:
                try:
                    ship_dt = datetime.strptime(order.expected_ship_date, "%b %d %Y")
                    is_overdue = ship_dt < today and order.status != "Shipped"
                except Exception:
                    pass

            if order.dispatch_risk == "High":
                if is_overdue:
                    issue = f"Overdue shipment — was due {order.expected_ship_date}"
                else:
                    issue = f"High dispatch risk — {order.status}"
                impact = f"Order {order.order_number} may fail to ship on time"
                if order.status == "Processing":
                    suggested = "Hold order & verify inventory"
                    action_steps = "Hold the order and verify inventory levels for this material before proceeding with dispatch."
                else:
                    suggested = "Prioritize dispatch"
                    action_steps = (
                        "Raise a query to investigate why this order is delayed. "
                        "Determine the root cause before prioritizing dispatch."
                    )
                priority = "High"
                status = "overdue" if is_overdue else "pending"
            else:
                issue = f"Moderate dispatch risk — {order.status}"
                impact = f"Potential delay for {order.customer}"
                suggested = f"Monitor stock for {order.material}"
                action_steps = f"Monitor stock levels for {order.material} and ensure availability for timely dispatch."
                priority = "Medium"
                status = "pending"

            if (order.order_number, order.customer, issue) in approved:
                continue

            actions.append({
                "id": 0,
                "source": "outbound",
                "priority": priority,
                "sku": order.order_number,  # fingerprint ref
                "product_name": order.material,
                "location": order.customer,  # fingerprint ref
                "order_number": order.order_number,
                "customer": order.customer,
                "material": order.material,
                "issue": issue,
                "impact": impact,
                "suggested": suggested,
                "action_steps": action_steps,
                "notify": "",
                "status": status,
            })

        # Sort: High first, overdue before pending within same priority
        actions.sort(key=lambda x: (
            priority_order.get(x["priority"], 3),
            0 if x["status"] == "overdue" else 1,
        ))

        for i, a in enumerate(actions, 1):
            a["id"] = i

        return {
            "open_action_count": len(actions),
            "overdue_count": sum(1 for a in actions if a["status"] == "overdue"),
            "high_priority_count": sum(1 for a in actions if a["priority"] == "High"),
            "resolvable_by_transfer": sum(1 for a in actions if a["suggested"] == "Transfer stock"),
            "actions": actions,
        }
    finally:
        db.close()


def approve_action(action: dict) -> dict:
    """
    Store approval fingerprint AND apply real data effects:
    - inbound: update PO status + risk_level to reflect expedite/resolution
    - outbound: update dispatch_risk + status to reflect action taken
    - inventory: fingerprint only (transfer/reorder tracked externally)
    """
    db = SessionLocal()
    try:
        source = action.get("source", "inventory")
        effects = {}

        # ── INBOUND: actually update the PO ───────────────────────────────
        if source == "inbound" and action.get("po_number"):
            po = db.query(PurchaseOrder).filter(
                PurchaseOrder.po_number == action["po_number"]
            ).first()
            if po:
                suggested = action.get("suggested", "")
                if "Expedite" in suggested or "expedite" in suggested:
                    po.status = "In Transit"
                    po.risk_level = "Medium"
                    effects = {"po_number": po.po_number, "new_status": "In Transit", "new_risk": "Medium",
                               "message": f"PO {po.po_number} marked as expedited — status updated to In Transit, risk reduced to Medium."}
                else:
                    po.risk_level = "Low"
                    effects = {"po_number": po.po_number, "new_risk": "Low",
                               "message": f"PO {po.po_number} confirmed with supplier — risk reduced to Low."}

        # ── OUTBOUND: actually update the order ───────────────────────────
        elif source == "outbound" and action.get("order_number"):
            order = db.query(OutboundOrder).filter(
                OutboundOrder.order_number == action["order_number"]
            ).first()
            if order:
                suggested = action.get("suggested", "")
                if "Hold" in suggested:
                    order.dispatch_risk = "Low"
                    order.status = "On Hold"
                    effects = {"order_number": order.order_number, "new_status": "On Hold", "new_risk": "Low",
                               "message": f"Order {order.order_number} placed on hold — dispatch risk cleared."}
                elif "Prioritize" in suggested or "dispatch" in suggested.lower():
                    order.dispatch_risk = "Low"
                    order.status = "Ready for Pickup"
                    effects = {"order_number": order.order_number, "new_status": "Ready for Pickup", "new_risk": "Low",
                               "message": f"Order {order.order_number} prioritized for dispatch — status updated."}
                else:
                    order.dispatch_risk = "Low"
                    effects = {"order_number": order.order_number, "new_risk": "Low",
                               "message": f"Order {order.order_number} monitored — dispatch risk reduced to Low."}

        # ── INVENTORY TRANSFER: record validated source site in effects ───
        if source == "inventory" and action.get("source_location"):
            src = action["source_location"]
            effects = {
                "source_location": src,
                "message": f"Transfer approved — initiate stock transfer from {src} to {action.get('location', 'target site')}.",
            }

        # ── FINGERPRINT (all sources) ─────────────────────────────────────
        existing = db.query(Action).filter(
            Action.sku == action["sku"],
            Action.location == action["location"],
            Action.issue == action["issue"],
        ).first()
        if existing:
            existing.status = "approved"
            existing.source_location = action.get("source_location", existing.source_location or "")
            existing.notification = action.get("notification", existing.notification or "")
        else:
            db.add(Action(
                sku=action["sku"],
                location=action["location"],
                issue=action["issue"],
                priority=action.get("priority", "Medium"),
                impact=action.get("impact", ""),
                suggested=action.get("suggested", ""),
                status="approved",
                source_location=action.get("source_location", ""),
                notification=action.get("notification", ""),
            ))

        db.commit()
        return {"success": True, "source": source, "effects": effects,
                "message": effects.get("message", "Action approved.")}
    finally:
        db.close()
