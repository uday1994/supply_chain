from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date as _Date
from services.rules_engine import approve_action, get_recommendations
from agents.validator import validate_action

router = APIRouter(prefix="/api/actions", tags=["actions"])


class ActionBody(BaseModel):
    sku: str
    location: str
    issue: str
    suggested: str
    priority: Optional[str] = "Medium"
    impact: Optional[str] = ""
    source: Optional[str] = "inventory"
    po_number: Optional[str] = None
    order_number: Optional[str] = None
    supplier: Optional[str] = None
    material: Optional[str] = None
    customer: Optional[str] = None


@router.post("/validate")
def validate(body: ActionBody):
    try:
        return validate_action(body.model_dump())
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/approve")
def approve(body: ActionBody):
    result = approve_action(body.model_dump())
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("message", "Approval failed"))
    return result


@router.post("/validate-approve")
def validate_and_approve(body: ActionBody):
    """
    Validate via AI agent first, then approve only if validation status is not 'blocked'.
    Returns combined validation + approval result.
    """
    try:
        validation = validate_action(body.model_dump())
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Validation failed: {e}")

    if validation.get("status") == "blocked":
        return {
            "approved": False,
            "validation": validation,
            "approval": None,
            "message": validation.get("verdict", "Action blocked by validator."),
        }

    # Enrich the action with validator's recommendations before approving
    action_data = body.model_dump()
    if validation.get("source_location"):
        action_data["source_location"] = validation["source_location"]
    if validation.get("notification"):
        action_data["notification"] = validation["notification"]

    try:
        approval = approve_action(action_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Approval failed: {e}")

    if not approval.get("success"):
        raise HTTPException(status_code=400, detail=approval.get("message", "Approval failed"))

    return {
        "approved": True,
        "validation": validation,
        "approval": approval,
        "message": approval.get("message", "Action approved."),
    }


# ═══════════════════════════════════════════════════════════════════════════════
# v1 Actions API  (GET /api/v1/actions)
# Shape matches ActionItem / ActionsResponse TypeScript contracts.
# ═══════════════════════════════════════════════════════════════════════════════

router_v1 = APIRouter(prefix="/api/v1/actions", tags=["actions-v1"])

_DATE_FMTS_A = ("%b %d %Y", "%Y-%m-%d")


def _parse_d_a(s) -> Optional[_Date]:
    if not isinstance(s, str):
        return None
    for fmt in _DATE_FMTS_A:
        try:
            return datetime.strptime(s.strip(), fmt).date()
        except ValueError:
            pass
    return None


# Split "issue" string into (issueText, issueRed) for the two-tone display
def _split_issue(source: str, issue: str) -> tuple[str, str]:
    if source == "inventory":
        if "Stockout" in issue or "stocked out" in issue.lower():
            idx = issue.find("in ")
            if idx >= 0:
                return issue[:idx], issue[idx:]
            return "Stockout ", "now"
        if "Low stock" in issue:
            parts = issue.split("—", 1)
            return "Low stock — ", parts[1].strip() if len(parts) > 1 else issue
        if "Excess" in issue:
            parts = issue.split("—", 1)
            return "Excess — ", parts[1].strip() if len(parts) > 1 else issue
    elif source == "inbound":
        if "delayed" in issue.lower():
            parts = issue.split("—", 1)
            return "Delayed ", parts[1].strip() if len(parts) > 1 else issue
        if "at risk" in issue.lower():
            parts = issue.split("—", 1)
            return "At risk ", parts[1].strip() if len(parts) > 1 else issue
    elif source == "outbound":
        if "Overdue" in issue:
            parts = issue.split("—", 1)
            return "Overdue — ", parts[1].strip() if len(parts) > 1 else issue
        parts = issue.split("—", 1)
        if len(parts) > 1:
            return parts[0].rstrip() + " ", parts[1].strip()
        return "Dispatch risk ", issue
    return issue, ""


_CAT_MAP = {"inventory": "Inventory", "inbound": "Inbound", "outbound": "Outbound"}
_ID_PREFIX = {"inventory": "i", "inbound": "b", "outbound": "c"}


@router_v1.get("")
def get_actions_v1(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    overdue: Optional[bool] = Query(None),
):
    """
    GET /api/v1/actions

    Returns paginated, filterable action items with an always-full summary block.
    """
    rec = get_recommendations()
    raw = rec["actions"]

    # ── Full-dataset summary (unaffected by filters) ─────────────────────────
    cat_counts  = {"Inventory": 0, "Inbound": 0, "Outbound": 0}
    overdue_cnt = 0
    high_cnt    = 0
    for a in raw:
        cat = _CAT_MAP.get(a.get("source", "inventory"), "Inventory")
        cat_counts[cat] = cat_counts.get(cat, 0) + 1
        if a.get("status") == "overdue":
            overdue_cnt += 1
        if a.get("priority") == "High":
            high_cnt += 1

    summary = {
        "overdueCount":      overdue_cnt,
        "highPriorityCount": high_cnt,
        "totalCount":        len(raw),
        "categoryCounts":    cat_counts,
    }

    # ── Build ActionItem list ─────────────────────────────────────────────────
    counters: dict[str, int] = {"inventory": 0, "inbound": 0, "outbound": 0}
    items = []
    for a in raw:
        src = a.get("source", "inventory")
        counters[src] = counters.get(src, 0) + 1
        action_id = f"{_ID_PREFIX.get(src, 'x')}{counters[src]:02d}"

        # Resolve SKU and location per category
        if src == "inventory":
            sku      = a.get("sku", "")
            location = a.get("location", "")
        elif src == "inbound":
            sku      = a.get("material") or a.get("product_name", a.get("sku", ""))
            location = a.get("supplier") or a.get("location", "")
        else:  # outbound
            sku      = a.get("material") or a.get("product_name", a.get("sku", ""))
            location = a.get("customer") or a.get("location", "")

        issue_text, issue_red = _split_issue(src, a.get("issue", ""))
        items.append({
            "id":        action_id,
            "priority":  a.get("priority", "Medium"),
            "sku":       sku,
            "location":  location,
            "issueText": issue_text,
            "issueRed":  issue_red,
            "whatToDo":  a.get("suggested", ""),
            "category":  _CAT_MAP.get(src, "Inventory"),
            "overdue":   a.get("status") == "overdue",
        })

    # ── Apply filters ─────────────────────────────────────────────────────────
    if isinstance(category, str) and category:
        items = [i for i in items if i["category"] == category]
    if isinstance(priority, str) and priority:
        items = [i for i in items if i["priority"] == priority]
    if isinstance(overdue, bool) and overdue:
        items = [i for i in items if i["overdue"]]

    return {
        "summary": summary,
        "total":   len(items),
        "items":   items,
    }

