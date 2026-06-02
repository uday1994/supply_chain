"""
Ask the Agent — natural language chat over supply chain data.
Takes a free-text question, queries all three services, and answers.
"""
import json
import os
import re

from dotenv import load_dotenv
from services.inventory_service import check_inventory_risks
from services.po_service import check_supply_delays
from services.rules_engine import get_recommendations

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

SYSTEM_PROMPT = """You are a supply chain intelligence assistant for an inventory dashboard.
You have access to real-time inventory, purchase order, and action queue data.
Each inbound PO includes a `delivery_site` (the HPE warehouse receiving the goods).
Each outbound order includes a `source_site` (the HPE warehouse from which goods are shipped).
Answer the planner's question in 2-4 sentences using only the data provided.
Be specific — use SKU names, location names, site names, and numbers from the data.
Do not invent facts. If the data doesn't answer the question, say so clearly."""


def _build_context() -> dict:
    return {
        "inventory": check_inventory_risks(),
        "supply_delays": check_supply_delays(),
        "recommendations": get_recommendations(),
    }


def _deterministic_answer(question: str, ctx: dict) -> str:
    inv = ctx["inventory"]
    po = ctx["supply_delays"]
    rec = ctx["recommendations"]

    q = question.lower()

    if any(w in q for w in ["critical", "urgent", "worst", "bad"]):
        critical = inv.get("critical_items", [])
        if critical:
            locs = list({i["location"] for i in critical})
            skus = list({i["sku"] for i in critical})
            return (
                f"The most critical items are SKUs {', '.join(skus[:3])} at {', '.join(locs)}. "
                f"These have fewer than 5 days of supply remaining and are flagged as urgent. "
                f"Immediate transfer or expediting is recommended."
            )

    if any(w in q for w in ["delay", "late", "po", "shipment", "inbound"]):
        delayed = po.get("delayed_pos", [])
        if delayed:
            po_list = ", ".join(p["po_number"] for p in delayed[:3])
            return (
                f"There are {len(delayed)} delayed inbound shipments: {po_list}. "
                f"These are either marked Late or have Delayed status. "
                f"Expediting the highest-risk ones is recommended."
            )

    if any(w in q for w in ["action", "approve", "queue", "pending"]):
        actions = rec.get("actions", [])
        high = [a for a in actions if a["priority"] == "High"]
        return (
            f"There are {rec['open_action_count']} open actions in the queue, "
            f"{rec['overdue_count']} of which are overdue. "
            f"{len(high)} are high priority — {', '.join(a['sku'] + ' at ' + a['location'] for a in high[:2])}. "
            f"Approving transfer actions can resolve {rec['resolvable_by_transfer']} of these immediately."
        )

    if any(w in q for w in ["transfer", "resolve", "fix", "help"]):
        return (
            f"{rec['resolvable_by_transfer']} of the {rec['open_action_count']} open actions "
            f"can be resolved through stock transfer between locations. "
            f"The highest impact transfer is for SKU A123 from Mumbai to Chennai, "
            f"which would prevent a stockout affecting 12 orders."
        )

    if any(w in q for w in ["location", "heatmap", "chennai", "mumbai", "bangalore", "delhi"]):
        health = inv.get("location_health", {})
        parts = [f"{loc}: {status}" for loc, status in health.items()]
        return (
            f"Current location health: {', '.join(parts)}. "
            f"Chennai is the most critical with multiple SKUs below 5 days of supply. "
            f"Bangalore and Delhi are currently healthy."
        )

    # Generic fallback
    return (
        f"Currently {inv['at_risk_sku_count']} SKUs are at risk across all locations, "
        f"with {inv['critical_shortage_count']} critical shortages. "
        f"There are {po['inbound_delay_count']} delayed inbound shipments and "
        f"{rec['open_action_count']} open actions awaiting approval."
    )


def ask_agent(question: str) -> dict:
    ctx = _build_context()

    try:
        if _client:
            response = _client.chat.completions.create(
                model=_MODEL,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": f"Supply chain data:\n{json.dumps(ctx, indent=2)}\n\nQuestion: {question}",
                    },
                ],
            )
            answer = response.choices[0].message.content or ""
            return {"answer": answer.strip(), "source": "llm"}
    except Exception:
        pass

    return {
        "answer": _deterministic_answer(question, ctx),
        "source": "local_agents",
    }
