"""
Root Cause Agent — analyses why a location is in critical or low-stock status.
Takes a location name, cross-references inventory + PO data, returns root cause.
"""
import json
import os
import re

from dotenv import load_dotenv
from database import SessionLocal
from models import Inventory, PurchaseOrder
from services.inventory_service import _dos, _classify

load_dotenv()

try:
    import httpx
    from groq import Groq
    _azure_client = Groq(
        api_key=os.getenv("GROQ_API_KEY"),
        http_client=httpx.Client(verify=False),
    )
    _AZURE_DEPLOYMENT = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
except Exception:
    _azure_client = None
    _AZURE_DEPLOYMENT = None


def _get_location_context(location: str) -> dict:
    db = SessionLocal()
    try:
        items = db.query(Inventory).filter(Inventory.location == location).all()
        all_pos = db.query(PurchaseOrder).all()

        sku_data = []
        for item in items:
            dos = _dos(item.stock_qty, item.daily_demand)
            risk = _classify(dos, item.stock_qty, item.reorder_point)
            sku_data.append({
                "sku": item.sku,
                "stock_qty": item.stock_qty,
                "daily_demand": item.daily_demand,
                "days_of_supply": dos,
                "risk_level": risk,
            })

        critical = [s for s in sku_data if s["risk_level"] == "critical"]
        low_stock = [s for s in sku_data if s["risk_level"] == "low_stock"]

        delayed_pos = [
            {
                "po_number": p.po_number,
                "supplier": p.supplier,
                "material": p.material,
                "status": p.status,
                "eta": p.eta,
                "risk_level": p.risk_level,
            }
            for p in all_pos
            if p.risk_level == "High" or p.status == "Delayed"
        ]

        worst_dos = min((s["days_of_supply"] for s in sku_data), default=999)
        if worst_dos < 5:
            overall = "Critical"
        elif worst_dos < 10:
            overall = "Low Stock"
        else:
            overall = "Healthy"

        return {
            "location": location,
            "overall_status": overall,
            "all_skus": sku_data,
            "critical_skus": critical,
            "low_stock_skus": low_stock,
            "delayed_inbound_pos": delayed_pos,
        }
    finally:
        db.close()


def _deterministic_root_cause(ctx: dict) -> dict:
    location = ctx["location"]
    status = ctx["overall_status"]
    critical = ctx["critical_skus"]
    low = ctx["low_stock_skus"]
    delayed = ctx["delayed_inbound_pos"]

    if status == "Healthy":
        return {
            "location": location,
            "status": "healthy",
            "headline": f"{location} is Healthy",
            "root_cause": f"All SKUs at {location} have sufficient days of supply. No immediate action required.",
            "affected_skus": [],
            "contributing_delays": [],
            "recommendation": "Continue monitoring. Set alerts if DOS drops below 10 days.",
        }

    affected = critical + low
    affected_skus = [s["sku"] for s in affected]

    # Root cause logic
    causes = []
    if len(critical) > 0:
        causes.append(
            f"{len(critical)} SKU(s) ({', '.join(s['sku'] for s in critical)}) are below 5 days of supply"
        )
    if len(delayed) > 0:
        causes.append(
            f"{len(delayed)} inbound PO(s) are delayed ({', '.join(p['po_number'] for p in delayed[:2])})"
        )
    if not delayed and len(critical) > 0:
        causes.append("no delayed inbound POs detected — likely a demand surge or missed reorder")

    root_cause_text = (
        f"{location} is in {status} status. Primary causes: {'; '.join(causes)}. "
        f"The combination of high demand and supply delays has eroded available inventory."
    )

    # Recommendation
    if delayed:
        rec = f"Expedite {delayed[0]['po_number']} from {delayed[0]['supplier']} or initiate stock transfer from a healthy location."
    elif critical:
        rec = f"Initiate emergency stock transfer for {critical[0]['sku']} immediately. Raise a new PO to replenish within 7 days."
    else:
        rec = f"Place replenishment orders for low-stock SKUs before they reach the critical threshold."

    return {
        "location": location,
        "status": status.lower().replace(" ", "_"),
        "headline": f"{location} — {status}",
        "root_cause": root_cause_text,
        "affected_skus": [
            {"sku": s["sku"], "days_of_supply": s["days_of_supply"], "risk_level": s["risk_level"]}
            for s in affected
        ],
        "contributing_delays": ctx["delayed_inbound_pos"][:3],
        "recommendation": rec,
    }


def get_root_cause(location: str) -> dict:
    ctx = _get_location_context(location)

    try:
        if _azure_client:
            prompt = f"""You are a supply chain root cause analyst.
Analyse why {location} is in its current inventory health status using the data below.

{json.dumps(ctx, indent=2)}

Respond ONLY with valid JSON in this exact shape:
{{
  "location": "{location}",
  "status": "critical" | "low_stock" | "healthy",
  "headline": "<short title>",
  "root_cause": "<2-3 sentences explaining WHY this location is in this state>",
  "affected_skus": [{{ "sku": "...", "days_of_supply": <number>, "risk_level": "..." }}],
  "contributing_delays": [{{ "po_number": "...", "supplier": "...", "risk_level": "..." }}],
  "recommendation": "<1 sentence recommended action>"
}}"""
            response = _azure_client.chat.completions.create(
                model=_AZURE_DEPLOYMENT,
                messages=[{"role": "user", "content": prompt}],
            )
            content = response.choices[0].message.content or ""
            content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
            result = json.loads(content)
            result["source"] = "llm"
            return result
    except Exception:
        pass

    result = _deterministic_root_cause(ctx)
    result["source"] = "local_agents"
    return result
