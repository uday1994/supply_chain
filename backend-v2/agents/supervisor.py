"""
Supervisor Agent — orchestrates the LangGraph supply-chain intelligence graph,
then optionally enhances the narrative with Groq LLM synthesis.

Execution flow:
  1. supply_chain_graph.invoke()  → runs all 4 LangGraph nodes sequentially
       inventory_risk_agent → supply_delay_agent → recommendations_agent → synthesizer
  2. Groq LLM (optional)          → enriches the narrative if the API is reachable
  3. Fallback                    → returns the graph's deterministic insight as-is
"""
import json
import os
import re

from dotenv import load_dotenv
from groq import Groq

from agents.graph import supply_chain_graph, GRAPH_TOPOLOGY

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

SYSTEM_PROMPT = """You are an inventory intelligence supervisor agent for a supply chain dashboard.
Each inbound PO has a `delivery_site` (the HPE warehouse receiving the goods).
Each outbound order has a `source_site` (the HPE warehouse from which goods are shipped).
Reference specific sites in your narrative when they are relevant to the risk or outlook.

Given the tool results already gathered by the LangGraph agents, respond ONLY with valid JSON:
{
  "insight": "<2-3 sentence narrative — focus on WHY risks are occurring, WHAT the downstream consequence is, and the near-term OUTLOOK. Mention specific sites where relevant. Do NOT restate raw counts.>",
  "confidence": <integer 0-100>,
  "summary": {
    "at_risk_skus": <int>,
    "critical_shortages": <int>,
    "inbound_delays": <int>,
    "open_actions": <int>,
    "resolvable_by_transfer": <int>
  }
}

Do not include markdown fences or any text outside the JSON object."""


def run_supervisor(query: str = "What needs attention today?") -> dict:
    """
    Run the full supply-chain intelligence pipeline:
      1. Invoke the LangGraph graph (always succeeds — deterministic workers + synthesizer).
      2. Optionally enhance the narrative with a Groq LLM call.
      3. Return the graph result if Azure OpenAI is unreachable (HPE proxy, quota, etc.).
    """
    # ── Step 1: LangGraph orchestration ──────────────────────────────────────
    state = supply_chain_graph.invoke({"query": query})

        # ── Step 2: Optional Groq LLM narrative enhancement ──────────────────────────
    try:
        context = json.dumps({
            "inventory":       state["inventory_result"],
            "supply_delays":   state["delay_result"],
            "recommendations": state["reco_result"],
        })
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": f"{query}\n\nAgent tool results:\n{context}"},
        ]
        response = client.chat.completions.create(model=DEPLOYMENT, messages=messages)
        content  = response.choices[0].message.content or ""
        content  = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
        result   = json.loads(content)
        result["source"]      = "llm"
        result["top_actions"] = state["top_actions"]
        return result

    except Exception:
        # Groq unreachable — return the LangGraph synthesizer output directly
        return dict(state)
