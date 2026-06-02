"""
Action Validator Agent
Before an action is approved, this agent checks:
  - Is the suggested action feasible given current stock?
  - Would it hurt the source location?
  - Is an inbound PO already coming to resolve this?
  - Is there a better alternative?

Returns a validation result with plain-English reasoning.
"""
import json
import os
import re

from dotenv import load_dotenv
from database import SessionLocal
from models import Inventory, PurchaseOrder, OutboundOrder
from services.inventory_service import _dos, _classify

load_dotenv()

try:
    import httpx
    from groq import Groq
    _client = Groq(
        api_key=os.getenv("GROQ_API_KEY"),
        http_client=httpx.Client(verify=False),
    )
    _MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
except Exception:
    _client = None
    _MODEL = None


def _get_action_context(action: dict) -> dict:
    """Build validation context — source-aware for inventory / inbound / outbound."""
    db = SessionLocal()
    source = action.get("source", "inventory")
    try:
        if source == "inbound":
            po = db.query(PurchaseOrder).filter(
                PurchaseOrder.po_number == (action.get("po_number") or action.get("sku"))
            ).first()
            return {
                "action": action,
                "po": {
                    "po_number": po.po_number, "supplier": po.supplier,
                    "material": po.material, "status": po.status,
                    "eta": po.eta, "risk_level": po.risk_level,
                } if po else {},
            }

        if source == "outbound":
            order = db.query(OutboundOrder).filter(
                OutboundOrder.order_number == (action.get("order_number") or action.get("sku"))
            ).first()
            return {
                "action": action,
                "order": {
                    "order_number": order.order_number, "customer": order.customer,
                    "material": order.material, "status": order.status,
                    "dispatch_risk": order.dispatch_risk,
                    "expected_ship_date": order.expected_ship_date,
                } if order else {},
            }

        # inventory (default)
        sku = action["sku"]
        sku_inventory = db.query(Inventory).filter(Inventory.sku == sku).all()
        inv_by_location = {}
        for item in sku_inventory:
            dos = _dos(item.stock_qty, item.daily_demand)
            inv_by_location[item.location] = {
                "stock_qty": item.stock_qty,
                "daily_demand": item.daily_demand,
                "reorder_point": item.reorder_point,
                "days_of_supply": dos,
                "risk_level": _classify(dos, item.reorder_point, item.stock_qty),
            }
        all_pos = db.query(PurchaseOrder).all()
        delayed_pos = [
            {"po_number": p.po_number, "supplier": p.supplier, "material": p.material,
             "status": p.status, "eta": p.eta, "risk_level": p.risk_level}
            for p in all_pos
            if p.risk_level == "High" or p.status == "Delayed"
        ]
        related_pos = [
            {"po_number": p.po_number, "supplier": p.supplier, "material": p.material,
             "status": p.status, "eta": p.eta, "risk_level": p.risk_level}
            for p in all_pos
            if p.risk_level != "High" and p.status not in ("Delayed",)
        ]
        return {
            "action": action,
            "inventory_by_location": inv_by_location,
            "related_pos_on_time": related_pos,
            "delayed_pos": delayed_pos,
        }
    finally:
        db.close()


def _deterministic_validate(ctx: dict) -> dict:
    """
    Rule-based validation when LLM is unavailable.
    """
    action = ctx["action"]
    source = action.get("source", "inventory")
    suggested = action.get("suggested", "")

    if source == "inbound":
        po = ctx.get("po", {})
        risk = po.get("risk_level", "Low")
        # Fall back to action fields when the DB lookup missed
        po_number = po.get("po_number") or action.get("po_number") or action.get("sku", "")
        supplier  = po.get("supplier")  or action.get("supplier", "")
        material  = po.get("material")  or action.get("material", "")
        eta       = po.get("eta")       or action.get("issue", "")
        if "Source alternate" in suggested:
            return {
                "status": "warning",
                "verdict": "Escalate to Logistics Coordinator for alternate supplier",
                "reasoning": (
                    f"{po_number} from {supplier} is significantly overdue "
                    f"(ETA: {eta}). Ask the Logistics Coordinator to identify and qualify "
                    f"an alternative supplier for {material} immediately."
                ),
                "notification": "Logistics Coordinator",
            }
        if "Expedite" in suggested:
            return {
                "status": "warning",
                "verdict": "Send notification to expedite shipment",
                "reasoning": (
                    f"{po_number} from {supplier} is marginally overdue "
                    f"(ETA: {eta}). Send notification to the supplier and Logistics Coordinator "
                    f"to expedite delivery of {material}."
                ),
                "notification": "Supplier + Logistics Coordinator",
            }
        return {
            "status": "safe",
            "verdict": "PO at moderate risk \u2014 confirm delivery timeline",
            "reasoning": (
                f"{po_number} from {supplier} has {risk} risk. "
                f"Current ETA: {eta}. Confirm the delivery date with the supplier and monitor for updates."
            ),
        }

    if source == "outbound":
        order = ctx.get("order", {})
        # Fall back to action-level priority when the DB lookup missed
        action_priority = action.get("priority", "Medium")
        risk = order.get("dispatch_risk") or ("High" if action_priority == "High" else "Low")
        order_number = order.get("order_number") or action.get("order_number") or action.get("sku", "")
        customer    = order.get("customer")    or action.get("customer", "")
        material    = order.get("material")    or action.get("material", "")
        status      = order.get("status",  "")
        ship_date   = order.get("expected_ship_date") or action.get("issue", "")
        if risk == "High":
            if "Prioritize" in suggested:
                return {
                    "status": "warning",
                    "verdict": "Raise a query \u2014 investigate delay before dispatching",
                    "reasoning": (
                        f"Order {order_number} for {customer} has high dispatch risk "
                        f"(status: {status}, ship date: {ship_date}). "
                        f"Before prioritizing dispatch, raise a query to investigate why this order is delayed "
                        f"and determine the root cause."
                    ),
                }
            return {
                "status": "warning",
                "verdict": "Hold order \u2014 verify inventory before approving",
                "reasoning": (
                    f"Order {order_number} for {customer} is in "
                    f"{status} state with high dispatch risk. "
                    f"Verify {material} stock levels before approving dispatch."
                ),
            }
        return {
            "status": "safe",
            "verdict": "Moderate dispatch risk \u2014 proceed with caution",
            "reasoning": (
                f"Order {order_number} has medium dispatch risk. "
                f"Ensure adequate stock of {material} is available by {ship_date}."
            ),
        }

    # inventory source
    inv = ctx["inventory_by_location"]
    delayed_pos = ctx["delayed_pos"]
    target_loc = action["location"]
    sku = action["sku"]

    target_inv = inv.get(target_loc, {})
    target_dos = target_inv.get("days_of_supply", 0)

    # Find healthy source locations for transfer
    healthy_sources = [
        loc for loc, data in inv.items()
        if loc != target_loc and data["risk_level"] in ("healthy", "excess")
        and data["stock_qty"] > data["reorder_point"] * 1.5
    ]
    low_sources = [
        loc for loc, data in inv.items()
        if loc != target_loc and data["risk_level"] == "low_stock"
    ]

    has_delayed_replenishment = len(delayed_pos) > 0

    if suggested == "Transfer stock":
        if healthy_sources:
            src = healthy_sources[0]
            src_inv = inv[src]
            transferable = round(src_inv["stock_qty"] - src_inv["reorder_point"], 0)
            days_covered = round(transferable / target_inv.get("daily_demand", 1), 1) if target_inv.get("daily_demand", 0) > 0 else 0
            return {
                "status": "safe",
                "verdict": "Safe to Approve \u2014 transfer from " + src,
                "reasoning": (
                    f"Transfer is feasible. {src} has {src_inv['stock_qty']:.0f} units "
                    f"({src_inv['days_of_supply']} days of supply) \u2014 well above its reorder point. "
                    f"Up to {transferable:.0f} units can be transferred, covering {target_loc} for "
                    f"approximately {days_covered} additional days without impacting {src}."
                ),
                "source_location": src,
            }
        elif low_sources:
            src = low_sources[0]
            return {
                "status": "warning",
                "verdict": "Proceed with Caution \u2014 source site is also low on stock",
                "reasoning": (
                    f"The only available source is {src}, which is also in low stock. "
                    f"A partial transfer may help {target_loc} short-term but could create "
                    f"a secondary shortage at {src}. Consider raising a PO instead and notifying the Stock Inventory Manager."
                ),
                "source_location": src,
                "notification": "Stock Inventory Manager",
            }
        else:
            return {
                "status": "blocked",
                "verdict": "No transfer source \u2014 Raise PO and notify Stock Inventory Manager",
                "reasoning": (
                    f"No location has sufficient stock of {sku} to transfer. "
                    f"All locations are at or below reorder point. "
                    f"Raise an emergency PO immediately and notify the Stock Inventory Manager."
                ),
                "notification": "Stock Inventory Manager",
            }

    elif suggested == "Raise PO":
        return {
            "status": "safe",
            "verdict": "Raise PO \u2014 notify Stock Inventory Manager",
            "reasoning": (
                f"{target_loc} has {target_dos} days of supply for {sku}, below the reorder threshold. "
                f"Request a new order from the supplier. "
                f"Notify the Stock Inventory Manager of this replenishment request."
            ),
            "notification": "Stock Inventory Manager",
        }

    elif suggested in ("Reallocate", "Reorder", "Follow up PO", "Emergency PO", "Monitor"):
        return {
            "status": "safe",
            "verdict": "Safe to Approve",
            "reasoning": (
                f"{target_loc} shows {target_dos} days of supply for {sku}. "
                f"'{suggested}' is a low-risk action that does not immediately affect other locations. "
                f"Approving will queue this for planner follow-up."
            ),
        }

    return {
        "status": "safe",
        "verdict": "Safe to Approve",
        "reasoning": f"No conflicts detected for {sku} at {target_loc}. Action can proceed.",
    }


def _llm_validate(ctx: dict) -> dict:
    prompt = f"""You are a supply chain validation agent. Analyse this proposed action and determine if it is safe to approve.

Apply these business rules strictly:
- INVENTORY "Transfer stock": Check if another site has sufficient stock.
  If yes → approve the transfer and identify the best source site.
  If no viable source → verdict must be blocked; recommend raising a PO and notifying the Stock Inventory Manager.
- INVENTORY "Raise PO": Approve and note that the Stock Inventory Manager must be notified to request a new supplier order.
- INBOUND "Expedite PO" (<2 days overdue): Send notification to the supplier and Logistics Coordinator to expedite shipment.
- INBOUND "Source alternate supplier" (≥2 days overdue): Escalate to the Logistics Coordinator to identify an alternative supplier.
- OUTBOUND "Prioritize dispatch": Before approving, require a query to be raised investigating why the order is delayed.
- OUTBOUND "Hold order & verify inventory": Verify material stock before approving.

Action details and current context:
{json.dumps(ctx, indent=2)}

Respond ONLY with valid JSON in this exact shape:
{{
  "status": "safe" | "warning" | "blocked",
  "verdict": "<short headline matching the business rule above>",
  "reasoning": "<2-3 sentence plain-English explanation applying the business rules>",
  "source_location": "<best source site if a transfer is recommended, else omit>",
  "notification": "<who to notify (e.g. Stock Inventory Manager, Logistics Coordinator), or empty string if none>"
}}

Base your reasoning strictly on the data provided. Do not invent data."""

    response = _client.chat.completions.create(
        model=_MODEL,
        messages=[{"role": "user", "content": prompt}],
    )
    content = response.choices[0].message.content or ""
    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
    result = json.loads(content)
    result["source"] = "llm"
    return result


def validate_action(action: dict) -> dict:
    """Validate a dynamically computed action dict."""
    ctx = _get_action_context(action)

    try:
        if _client:
            result = _llm_validate(ctx)
        else:
            result = _deterministic_validate(ctx)
    except Exception:
        result = _deterministic_validate(ctx)

    result.setdefault("source", "local_agents")
    return result
