"""
LangGraph Supply Chain Intelligence Graph
==========================================
Orchestrates three specialist worker agents and a supervisor synthesizer.

Graph topology (sequential):

  START
    └─→ inventory_risk_agent   — scans all SKUs for shortage / DOS risk
          └─→ supply_delay_agent  — scans inbound POs + outbound orders
                └─→ recommendations_agent  — generates prioritised action queue
                      └─→ synthesizer  — supervisor: builds insight + top actions
                            └─→ END

Each node writes its result into the shared SupplyChainState. The synthesizer
reads all three tool results and produces the final business narrative.
"""

from typing import TypedDict, List

from langgraph.graph import StateGraph, START, END

from services.inventory_service import check_inventory_risks
from services.po_service import check_supply_delays
from services.rules_engine import get_recommendations


# ── Shared state ─────────────────────────────────────────────────────────────

class SupplyChainState(TypedDict, total=False):
    """State flowing through the supply-chain graph."""
    query:             str
    inventory_result:  dict
    delay_result:      dict
    reco_result:       dict
    insight:           str
    confidence:        int
    top_actions:       List[dict]
    summary:           dict
    source:            str


# ── Worker nodes ─────────────────────────────────────────────────────────────

def inventory_risk_agent(state: SupplyChainState) -> dict:
    """
    Agent 1 — Inventory Risk
    Scans all SKUs across every warehouse location.
    Returns at-risk items, critical shortage counts,
    days-of-supply averages, and per-location health labels.
    """
    return {"inventory_result": check_inventory_risks()}


def supply_delay_agent(state: SupplyChainState) -> dict:
    """
    Agent 2 — Supply Delay
    Scans inbound purchase orders for late / delayed POs and
    outbound orders for dispatch risk.
    """
    return {"delay_result": check_supply_delays()}


def recommendations_agent(state: SupplyChainState) -> dict:
    """
    Agent 3 — Recommendations
    Generates a prioritised action queue from the current
    inventory risk and supply-chain state.
    """
    return {"reco_result": get_recommendations()}


# ── Supervisor: synthesizer node ─────────────────────────────────────────────

def _action_label(a: dict) -> str:
    """Build a human-readable action label from a recommendation dict."""
    src = a.get("source", "inventory")
    if src == "inventory":
        return (
            f"Transfer {a.get('sku', '')} to {a.get('location', '')} "
            f"— {a.get('issue', '')}"
        )
    if src == "inbound":
        return (
            f"Expedite {a.get('po_number', a.get('sku', ''))} with "
            f"{a.get('supplier', a.get('location', ''))} — {a.get('issue', '')}"
        )
    if src == "outbound":
        return (
            f"Resolve {a.get('order_number', a.get('sku', ''))} for "
            f"{a.get('customer', a.get('location', ''))} — {a.get('issue', '')}"
        )
    return a.get("suggested", "")


def synthesizer(state: SupplyChainState) -> dict:
    """
    Supervisor Synthesizer
    Aggregates all three agent outputs and produces:
      - A 2-3 sentence business insight narrative
      - A confidence score
      - A KPI summary dict
      - The top-3 prioritised actions
    """
    inv = state["inventory_result"]
    po  = state["delay_result"]
    rec = state["reco_result"]

    at_risk      = inv["at_risk_sku_count"]
    critical     = inv["critical_shortage_count"]
    delays       = po["inbound_delay_count"]
    open_actions = rec["open_action_count"]
    transfer     = rec["resolvable_by_transfer"]

    health        = inv.get("location_health", {})
    critical_locs = [loc for loc, s in health.items() if s == "Critical"]
    low_locs      = [loc for loc, s in health.items() if s == "Low Stock"]

    delayed_suppliers = list({p["supplier"] for p in po.get("delayed_pos", [])})[:2]
    risky_customers   = list({o["customer"] for o in po.get("risky_outbound", [])})[:2]

    # ── Root-cause sentence ──────────────────────────────────────────────────
    if delayed_suppliers and critical_locs:
        cause = (
            f"Supplier-side delays from {' and '.join(delayed_suppliers)} are "
            f"starving critical SKUs at {', '.join(critical_locs)}, driving stockout risk."
        )
    elif delayed_suppliers:
        cause = (
            f"Late shipments from {' and '.join(delayed_suppliers)} are the root cause "
            f"of today's inbound risk — original ETAs were missed by over a week."
        )
    elif critical_locs:
        cause = (
            f"Stockout conditions at {', '.join(critical_locs)} have developed faster "
            f"than replenishment can cover, leaving zero buffer on critical SKUs."
        )
    elif low_locs:
        cause = (
            f"Inventory drawdown at {', '.join(low_locs)} is accelerating, "
            f"with days-of-supply falling below safe thresholds."
        )
    else:
        cause = (
            "Supply chain is operating within normal parameters "
            "with no critical disruptions detected."
        )

    # ── Consequence sentence ─────────────────────────────────────────────────
    if risky_customers:
        consequence = (
            f" This is directly blocking outbound fulfilment for "
            f"{' and '.join(risky_customers)}, with shipments already past their dispatch dates."
        )
    elif delays > 0 and critical > 0:
        consequence = (
            " Without intervention, current shortages will cascade into outbound delays "
            "— inventory buffers are too thin to absorb further slippage."
        )
    elif delays > 0:
        consequence = (
            " Downstream orders remain at risk if inbound delays are not "
            "escalated to suppliers immediately."
        )
    elif critical > 0:
        consequence = (
            " Emergency stock transfers from surplus locations can mitigate "
            "impact without waiting for new procurement."
        )
    else:
        consequence = ""

    # ── Outlook sentence ─────────────────────────────────────────────────────
    if transfer > 0:
        outlook = (
            f" Internal reallocation can resolve {transfer} case"
            f"{'s' if transfer > 1 else ''} today without new purchase orders."
        )
    elif open_actions > 0:
        outlook = (
            " Actioning the top priorities in the queue now will contain "
            "the risk before it escalates further."
        )
    else:
        outlook = " Continue monitoring — no immediate escalation required."

    return {
        "insight": cause + consequence + outlook,
        "confidence": 94,
        "summary": {
            "at_risk_skus":          at_risk,
            "critical_shortages":    critical,
            "inbound_delays":        delays,
            "open_actions":          open_actions,
            "resolvable_by_transfer": transfer,
        },
        "top_actions": [
            {
                "priority": a["priority"],
                "action":   _action_label(a),
                "source":   a.get("source", "inventory"),
            }
            for a in rec.get("actions", [])[:3]
        ],
        "source": "langgraph",
    }


# ── Build and compile the graph ───────────────────────────────────────────────

_workflow = StateGraph(SupplyChainState)

_workflow.add_node("inventory_risk_agent",  inventory_risk_agent)
_workflow.add_node("supply_delay_agent",    supply_delay_agent)
_workflow.add_node("recommendations_agent", recommendations_agent)
_workflow.add_node("synthesizer",           synthesizer)

_workflow.add_edge(START,                   "inventory_risk_agent")
_workflow.add_edge("inventory_risk_agent",  "supply_delay_agent")
_workflow.add_edge("supply_delay_agent",    "recommendations_agent")
_workflow.add_edge("recommendations_agent", "synthesizer")
_workflow.add_edge("synthesizer",           END)

supply_chain_graph = _workflow.compile()


# ── Graph topology metadata (exposed by /api/agents/graph-topology) ──────────

GRAPH_TOPOLOGY = {
    "framework": "LangGraph 1.2.0",
    "pattern":   "Sequential multi-agent orchestration with supervisor synthesis",
    "nodes": [
        {
            "id":          "inventory_risk_agent",
            "label":       "Inventory Risk Agent",
            "role":        "worker",
            "description": "Scans all SKUs across warehouse locations for shortage and days-of-supply risk",
        },
        {
            "id":          "supply_delay_agent",
            "label":       "Supply Delay Agent",
            "role":        "worker",
            "description": "Scans inbound POs and outbound orders for delays and dispatch risk",
        },
        {
            "id":          "recommendations_agent",
            "label":       "Recommendations Agent",
            "role":        "worker",
            "description": "Generates a prioritised action queue from current risk state",
        },
        {
            "id":          "synthesizer",
            "label":       "Supervisor Synthesizer",
            "role":        "supervisor",
            "description": "Aggregates all agent outputs into a business insight narrative and top actions",
        },
    ],
    "edges": [
        {"from": "__start__",             "to": "inventory_risk_agent"},
        {"from": "inventory_risk_agent",  "to": "supply_delay_agent"},
        {"from": "supply_delay_agent",    "to": "recommendations_agent"},
        {"from": "recommendations_agent", "to": "synthesizer"},
        {"from": "synthesizer",           "to": "__end__"},
    ],
}
