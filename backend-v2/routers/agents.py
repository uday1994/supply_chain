import json
import time
import uuid
from collections import OrderedDict
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agents.supervisor import run_supervisor
from agents.chat_agent import ask_agent
from agents.root_cause import get_root_cause
from agents.graph import GRAPH_TOPOLOGY
from services.po_service import check_supply_delays

router = APIRouter(prefix="/api/agents", tags=["agents"])

# ── In-memory conversation store (keyed by conversation id) ──────────────────
# OrderedDict keeps insertion order so we can return "most recent first"
_conversations: OrderedDict[str, dict] = OrderedDict()

_SUGGESTIONS = [
    {"icon": "⚠️", "text": "What SKUs are critically low right now?", "category": "Inventory"},
    {"icon": "🚚", "text": "Are there any delayed inbound shipments?", "category": "Supply"},
    {"icon": "📦", "text": "Which warehouse sites are at risk?", "category": "Inventory"},
    {"icon": "✅", "text": "What actions can I approve to fix shortages?", "category": "Actions"},
    {"icon": "📊", "text": "Give me an overall supply chain health summary.", "category": "Overview"},
    {"icon": "🔍", "text": "What is causing the critical stock at Chennai?", "category": "Root Cause"},
]


def _make_id() -> str:
    return str(uuid.uuid4())


def _now_ms() -> int:
    return int(time.time() * 1000)


def _upsert_conversation(conv_id: Optional[str], user_text: str, assistant_text: str) -> str:
    """Create or update a conversation with a user+assistant message pair."""
    ts = _now_ms()
    if conv_id and conv_id in _conversations:
        conv = _conversations[conv_id]
        conv["messages"].append({"id": _make_id(), "role": "user", "content": user_text, "timestamp": ts})
        conv["messages"].append({"id": _make_id(), "role": "assistant", "content": assistant_text, "timestamp": ts + 1})
        conv["updatedAt"] = ts
        # Move to end (most recent)
        _conversations.move_to_end(conv_id)
        return conv_id
    else:
        new_id = _make_id()
        title = user_text[:60] + ("…" if len(user_text) > 60 else "")
        _conversations[new_id] = {
            "id": new_id,
            "title": title,
            "messages": [
                {"id": _make_id(), "role": "user", "content": user_text, "timestamp": ts},
                {"id": _make_id(), "role": "assistant", "content": assistant_text, "timestamp": ts + 1},
            ],
            "createdAt": ts,
            "updatedAt": ts,
        }
        return new_id


# ── Models ────────────────────────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    query: str = "What needs attention today?"


class ChatRequest(BaseModel):
    question: str


class StreamRequest(BaseModel):
    message: str
    conversationId: Optional[str] = None


# ── Existing endpoints ────────────────────────────────────────────────────────

@router.post("/analyze")
def analyze(request: AnalyzeRequest):
    try:
        return run_supervisor(request.query)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chat")
def chat(request: ChatRequest):
    try:
        return ask_agent(request.question)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Streaming chat ────────────────────────────────────────────────────────────

@router.post("/stream")
def stream_chat(request: StreamRequest):
    """
    SSE endpoint — streams the assistant reply token-by-token (word chunks),
    then emits a final 'meta' event with the conversation id.
    """
    def event_generator():
        try:
            result = ask_agent(request.message)
            answer: str = result.get("answer", "")

            # Stream word by word so the UI shows typing effect
            words = answer.split(" ")
            for i, word in enumerate(words):
                chunk = word if i == 0 else " " + word
                payload = json.dumps({"type": "chunk", "content": chunk})
                yield f"data: {payload}\n\n"

            # Persist conversation and emit meta
            conv_id = _upsert_conversation(request.conversationId, request.message, answer)
            meta = json.dumps({"type": "meta", "content": "", "conversationId": conv_id})
            yield f"data: {meta}\n\n"
            yield "data: [DONE]\n\n"

        except Exception as exc:
            err = json.dumps({"type": "chunk", "content": f"Error: {exc}"})
            yield f"data: {err}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── Conversation history ──────────────────────────────────────────────────────

@router.get("/history")
def get_history(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100)):
    all_convs = list(reversed(list(_conversations.values())))  # most recent first
    total = len(all_convs)
    start = (page - 1) * limit
    summaries = [
        {"id": c["id"], "title": c["title"], "createdAt": c["createdAt"], "updatedAt": c["updatedAt"]}
        for c in all_convs[start: start + limit]
    ]
    return {"conversations": summaries, "total": total}


@router.get("/history/{conversation_id}")
def get_conversation(conversation_id: str):
    conv = _conversations.get(conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv


@router.delete("/history/{conversation_id}")
def delete_conversation(conversation_id: str):
    if conversation_id not in _conversations:
        raise HTTPException(status_code=404, detail="Conversation not found")
    del _conversations[conversation_id]
    return {"deleted": conversation_id}


# ── Search ────────────────────────────────────────────────────────────────────

@router.get("/search")
def search_chats(query: str = Query(...), limit: int = Query(10, ge=1, le=50)):
    q = query.lower()
    results = []
    for conv in reversed(list(_conversations.values())):
        snippets = [
            {"role": m["role"], "content": m["content"], "timestamp": m["timestamp"]}
            for m in conv["messages"]
            if q in m["content"].lower()
        ]
        if snippets:
            summary = {"id": conv["id"], "title": conv["title"], "createdAt": conv["createdAt"], "updatedAt": conv["updatedAt"]}
            results.append({"conversation": summary, "snippets": snippets[:3]})
        if len(results) >= limit:
            break
    return {"results": results, "total": len(results)}


# ── Suggestions ───────────────────────────────────────────────────────────────

@router.get("/suggestions")
def get_suggestions():
    return {"suggestions": _SUGGESTIONS}


@router.get("/root-cause/{location}")
def root_cause(location: str):
    try:
        return get_root_cause(location)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/graph-topology")
def graph_topology():
    """Returns the LangGraph node/edge topology for display in the UI."""
    return GRAPH_TOPOLOGY


@router.get("/supply-delay")
def supply_delay():
    try:
        from agents.delay_agent import run_delay_agent

        agent_result = run_delay_agent()

        # Full table data (for display in UI)
        data = check_supply_delays()
        delayed = data["delayed_pos"]
        risky = data["risky_outbound"]

        for po in delayed:
            if po["risk_level"] == "High":
                po["recommendation"] = "Expedite or source from alternative supplier"
            elif po["risk_level"] == "Medium":
                po["recommendation"] = "Contact supplier for status update"
            else:
                po["recommendation"] = "Monitor closely"

        critical_suppliers = list({p["supplier"] for p in delayed if p["risk_level"] == "High"})

        return {
            "stats": {
                "delayed_pos": len(delayed),
                "risky_outbound": len(risky),
                "critical_suppliers": critical_suppliers,
            },
            "delayed_inbound": delayed,
            "risky_outbound": risky,
            "insight": agent_result["insight"],
            "severity": agent_result.get("severity", "warning"),
            "recommendations": agent_result["recommendations"],
            "tool_trace": agent_result["tool_trace"],
            "ai_generated": agent_result.get("ai_generated", False),
            "confidence": agent_result.get("confidence", 80),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
