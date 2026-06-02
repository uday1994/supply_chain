"""
Supply Delay Agent — multi-step tool-calling agent.

Flow:
  1. LLM plans which tools to call (scan_delayed_pos, scan_risky_outbound,
     check_inventory_impact) via Groq function-calling.
  2. Each tool result is fed back to the LLM.
  3. LLM synthesises a structured JSON insight.
  4. If Groq is unreachable (key missing / network error), a deterministic fallback
     runs the same three tools locally and builds the insight with rules.
"""

import json
import os
from datetime import date

from dotenv import load_dotenv
from groq import Groq

from services.po_service import check_supply_delays
from services.inventory_service import check_inventory_risks

load_dotenv()

try:
    import httpx
    client = Groq(
        api_key=os.getenv("GROQ_API_KEY"),
        http_client=httpx.Client(verify=False),
    )
    DEPLOYMENT = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
except Exception:
    client = None
    DEPLOYMENT = None
TODAY = date.today().isoformat()

# ── Tool definitions sent to the LLM ─────────────────────────────────────────
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "scan_delayed_pos",
            "description": (
                "Scan all inbound purchase orders and return any that are "
                "delayed or at risk of being late, including days overdue and risk level."
            ),
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "scan_risky_outbound",
            "description": (
                "Scan all outbound orders and return orders at high or medium "
                "dispatch risk, grouped by urgency."
            ),
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_inventory_impact",
            "description": (
                "Check current inventory levels across all locations and return "
                "at-risk SKU counts, critical shortage counts, and location health."
            ),
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
]

SYSTEM_PROMPT = f"""You are a Supply Chain Delay Analysis Agent. Today is {TODAY}.

Your job: identify supply chain delays and risks, then recommend actions.
Each inbound PO includes a `delivery_site` (the HPE warehouse receiving the goods).
Each outbound order includes a `source_site` (the HPE warehouse shipping the goods).
Mention specific sites when they are relevant to the delay or risk.

STEP 1 — Call all three tools in this order:
  1. scan_delayed_pos
  2. scan_risky_outbound
  3. check_inventory_impact

STEP 2 — After all tool results are available, respond ONLY with valid JSON:
{{
  "insight": "<2-3 sentence business summary mentioning specific suppliers, SKUs, sites or counts>",
  "severity": "critical" | "warning" | "ok",
  "recommendations": ["<action 1>", "<action 2>", "<action 3>"],
  "confidence": <integer 0-100>
}}

Do not output any markdown, code fences, or text outside the JSON object."""


# ── Tool execution ────────────────────────────────────────────────────────────
def _run_tool(name: str) -> dict:
    if name == "scan_delayed_pos":
        data = check_supply_delays()
        pos = data["delayed_pos"]
        return {
            "count": len(pos),
            "high_risk": sum(1 for p in pos if p.get("risk_level") == "High"),
            "suppliers": list({p["supplier"] for p in pos if p.get("risk_level") == "High"}),
            "delayed_pos": [
                {k: v for k, v in p.items() if k in ("po_number", "supplier", "material", "status", "eta", "risk_level")}
                for p in pos
            ],
        }

    if name == "scan_risky_outbound":
        data = check_supply_delays()
        orders = data["risky_outbound"]
        return {
            "count": len(orders),
            "high_risk": sum(1 for o in orders if o.get("dispatch_risk") == "High"),
            "risky_outbound": [
                {k: v for k, v in o.items() if k in ("order_number", "customer", "material", "status", "dispatch_risk", "expected_ship_date")}
                for o in orders
            ],
        }

    if name == "check_inventory_impact":
        data = check_inventory_risks()
        return {
            "at_risk_skus": data["at_risk_sku_count"],
            "critical_shortages": data["critical_shortage_count"],
            "location_health": data.get("location_health", {}),
        }

    return {}


def _summarise(name: str, result: dict) -> str:
    if name == "scan_delayed_pos":
        return f"Found {result.get('count', 0)} delayed POs ({result.get('high_risk', 0)} high-risk)"
    if name == "scan_risky_outbound":
        return f"Found {result.get('count', 0)} at-risk outbound orders ({result.get('high_risk', 0)} high-risk)"
    if name == "check_inventory_impact":
        return (
            f"{result.get('at_risk_skus', 0)} at-risk SKUs, "
            f"{result.get('critical_shortages', 0)} critical shortages"
        )
    return str(result)


# ── Deterministic fallback ────────────────────────────────────────────────────
def _deterministic_fallback(tool_results: list[dict]) -> dict:
    delayed = []
    risky_out = []
    inv = {}

    for t in tool_results:
        name = t["name"]
        r = t["result"]
        if name == "scan_delayed_pos":
            delayed = r.get("delayed_pos", [])
        elif name == "scan_risky_outbound":
            risky_out = r.get("risky_outbound", [])
        elif name == "check_inventory_impact":
            inv = r

    high_count = sum(1 for p in delayed if p.get("risk_level") == "High")
    critical_suppliers = list({p["supplier"] for p in delayed if p.get("risk_level") == "High"})
    high_out = sum(1 for o in risky_out if o.get("dispatch_risk") == "High")
    critical_skus = inv.get("critical_shortages", 0)

    severity = "critical" if high_count > 0 else "warning" if delayed else "ok"

    if high_count > 0:
        supplier_str = ", ".join(critical_suppliers) if critical_suppliers else "unknown suppliers"
        insight = (
            f"{high_count} inbound PO{'s are' if high_count > 1 else ' is'} critically overdue "
            f"from {supplier_str}."
        )
        if critical_skus > 0:
            insight += (
                f" {critical_skus} SKU{'s are' if critical_skus > 1 else ' is'} at critical stock "
                f"levels — immediate action required."
            )
        if high_out > 0:
            insight += (
                f" {high_out} outbound order{'s are' if high_out > 1 else ' is'} at high dispatch risk."
            )
    elif delayed:
        insight = (
            f"{len(delayed)} POs are showing moderate delays. "
            f"Supplier communications should be proactively chased."
        )
        if critical_skus > 0:
            insight += f" {critical_skus} SKUs are at low stock — monitor incoming shipments closely."
    else:
        insight = "No critical supply delays detected. All inbound POs are on track and inventory levels are stable."

    recommendations = []
    if high_count > 0:
        recommendations.append(
            f"Escalate immediately with {', '.join(critical_suppliers)} for expedited shipping"
        )
    if critical_skus > 0:
        recommendations.append(
            f"Trigger emergency reorder for {critical_skus} critical SKU{'s' if critical_skus > 1 else ''}"
        )
    if high_out > 0:
        recommendations.append(
            f"Review {high_out} high-risk outbound order{'s' if high_out > 1 else ''} — consider partial fulfillment"
        )
    if len(delayed) - high_count > 0:
        recommendations.append("Proactively chase medium-risk POs before they escalate")
    if not recommendations:
        recommendations.append("Continue regular monitoring — no immediate action needed")

    return {
        "insight": insight,
        "severity": severity,
        "recommendations": recommendations[:3],
        "confidence": 85,
        "ai_generated": False,
    }


# ── Main agent entry point ────────────────────────────────────────────────────
def run_delay_agent() -> dict:
    """
    Run the Supply Delay Agent.
    Attempts Groq tool-calling; falls back to deterministic logic on failure.
    Returns: tool_trace, insight, severity, recommendations, confidence, ai_generated.
    """
    tool_trace: list[dict] = []
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Analyse the supply chain for delays and risks as of {TODAY}."},
    ]

    try:
        # ── Groq agentic loop ────────────────────────────────────────────
        for _ in range(8):
            resp = client.chat.completions.create(
                model=DEPLOYMENT,
                messages=messages,
                tools=TOOLS,
                tool_choice="auto",
                max_tokens=1024,
                temperature=0.2,
            )
            msg = resp.choices[0].message

            if not msg.tool_calls:
                # LLM returned the final JSON answer
                raw = (msg.content or "").strip().strip("```json").strip("```").strip()
                parsed = json.loads(raw)
                return {
                    "tool_trace": tool_trace,
                    "insight": parsed.get("insight", ""),
                    "severity": parsed.get("severity", "warning"),
                    "recommendations": parsed.get("recommendations", []),
                    "confidence": parsed.get("confidence", 80),
                    "ai_generated": True,
                }

            # Execute each tool the LLM requested
            messages.append({
                "role": "assistant",
                "tool_calls": msg.tool_calls,
                "content": msg.content or "",
            })
            for tc in msg.tool_calls:
                name = tc.function.name
                result = _run_tool(name)
                tool_trace.append({
                    "tool": name,
                    "result_summary": _summarise(name, result),
                })
                messages.append({
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "name": name,
                    "content": json.dumps(result),
                })

        raise RuntimeError("Agent loop exceeded max iterations without a final answer")

    except Exception:
        # Azure OpenAI blocked / failed — run tools locally, use deterministic fallback
        tool_trace = []
        tool_data = []
        for tool_name in ["scan_delayed_pos", "scan_risky_outbound", "check_inventory_impact"]:
            result = _run_tool(tool_name)
            tool_trace.append({
                "tool": tool_name,
                "result_summary": _summarise(tool_name, result),
            })
            tool_data.append({"name": tool_name, "result": result})

        fb = _deterministic_fallback(tool_data)
        return {**fb, "tool_trace": tool_trace}
