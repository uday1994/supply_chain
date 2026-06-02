from fastapi import APIRouter, Query
from typing import Optional
from datetime import datetime, date as _Date
from collections import Counter

from services.inventory_service import check_inventory_risks
from services.po_service import check_supply_delays

router = APIRouter(prefix="/api/v1/supply-agent", tags=["supply-agent"])

# ── Helpers ────────────────────────────────────────────────────────────────────

_DATE_FMTS = ("%b %d %Y", "%Y-%m-%d")


def _parse_d(s) -> Optional[_Date]:
    if not isinstance(s, str):
        return None
    for fmt in _DATE_FMTS:
        try:
            return datetime.strptime(s.strip(), fmt).date()
        except ValueError:
            pass
    return None


def _in_range(d_str: str, from_d, to_d) -> bool:
    if not from_d and not to_d:
        return True
    d = _parse_d(d_str)
    if d is None:
        return True
    if from_d and d < from_d:
        return False
    if to_d and d > to_d:
        return False
    return True


def _to_iso(d_str: str) -> str:
    """Convert "May 22 2026" → "2026-05-22"; pass ISO strings through unchanged."""
    d = _parse_d(d_str)
    return d.isoformat() if d else d_str


def _overdue_label(d_str: str, today: _Date) -> Optional[str]:
    d = _parse_d(d_str)
    if d is None:
        return None
    diff = (today - d).days
    return f"{diff}d overdue" if diff > 0 else None


# DB status → TrackStatus
_PO_TRACK_STATUS: dict[str, str] = {
    "Delayed":       "Delayed",
    "In Transit":    "In Transit",
    "Arriving Soon": "In Transit",
    "Shipped":       "In Transit",
    "Ordered":       "On Schedule",
    "Pending":       "On Schedule",
    "Delivered":     "On Schedule",
}

_OUT_TRACK_STATUS: dict[str, str] = {
    "Delayed":          "Delayed",
    "Shipped":          "In Transit",
    "Ready for Pickup": "Ready for Pickup",
    "Processing":       "On Schedule",
    "Packing":          "On Schedule",
    "Scheduled":        "On Schedule",
    "Delivered":        "On Schedule",
    "On Hold":          "Delayed",
}

# DB risk_level → RiskLevel
_RISK_MAP = {"High": "HIGH", "Medium": "MEDIUM", "Low": "LOW"}
_RISK_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}

# Outbound fulfilment score = status base − risk penalty
_OUT_STATUS_BASE = {
    "Delivered": 98, "Shipped": 88, "Ready for Pickup": 78,
    "Packing": 70,   "Scheduled": 62, "Processing": 55,
    "Pending": 45,   "Delayed": 20,  "On Hold": 25,
}
_RISK_PENALTY = {"High": 40, "Medium": 15, "Low": 0}


# ── GET /api/v1/supply-agent/overview ─────────────────────────────────────────


@router.get("/overview")
def get_agent_overview(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
):
    from_d = _parse_d(from_) if isinstance(from_, str) else None
    to_d   = _parse_d(to)    if isinstance(to,    str) else None

    inv = check_inventory_risks()
    po  = check_supply_delays()

    delayed_pos = [
        p for p in po["delayed_pos"]
        if _in_range(p.get("order_date", ""), from_d, to_d)
    ]
    risky_out = [
        o for o in po["risky_outbound"]
        if _in_range(o.get("order_date", ""), from_d, to_d)
    ]

    overdue_suppliers    = sorted({p["supplier"] for p in delayed_pos})
    critical_sku_count   = inv["critical_shortage_count"]
    immediate_actions    = critical_sku_count + len(delayed_pos)
    confidence_pct       = min(98, 90 + min(8, len(overdue_suppliers) * 2))

    # Recommended actions
    sup_str = ", ".join(overdue_suppliers[:5])
    actions_list = []
    idx = 1
    if overdue_suppliers:
        actions_list.append({
            "id":   idx,
            "text": f"Escalate immediately with {sup_str} for expedited shipping.",
        })
        idx += 1
    if critical_sku_count > 0:
        actions_list.append({
            "id":   idx,
            "text": f"Trigger emergency reorder for {critical_sku_count} critical SKUs.",
        })
        idx += 1
    if risky_out:
        actions_list.append({
            "id":   idx,
            "text": (
                f"Review {len(risky_out)} high-risk outbound "
                f"order{'s' if len(risky_out) != 1 else ''} — consider partial fulfillment."
            ),
        })
        idx += 1
    if not actions_list:
        actions_list.append({"id": 1, "text": "No immediate escalations required — system healthy."})

    # Attention items: delayed POs (with or without impacted outbound orders)
    today = datetime.today().date()
    attention_items = []
    for p in delayed_pos:
        affected    = p.get("affected_outbound", [])
        blocks_ord  = affected[0]["order_number"] if affected else "—"
        blocks_lbl  = affected[0]["customer"]     if affected else "No direct outbound impact"
        attention_items.append({
            "po":          p["po_number"],
            "supplier":    p["supplier"],
            "sku":         p["material"],
            "eta":         _to_iso(p.get("eta", "")),
            "blocksOrder": blocks_ord,
            "blocksLabel": blocks_lbl,
            "suggestion":  "Expedite or source from alternative supplier.",
            "priority":    "HIGH",
        })

    # Add high-risk outbound orders not already covered by a delayed PO
    covered = {
        p.get("affected_outbound", [{}])[0].get("order_number")
        for p in delayed_pos if p.get("affected_outbound")
    }
    for o in risky_out:
        if o["order_number"] not in covered:
            attention_items.append({
                "po":          "—",
                "supplier":    "—",
                "sku":         o["material"],
                "eta":         _to_iso(o.get("expected_ship_date", "")),
                "blocksOrder": o["order_number"],
                "blocksLabel": o["customer"],
                "suggestion":  "Prioritize dispatch or reallocate inventory.",
                "priority":    "HIGH",
            })

    return {
        "lastRunAt":     datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "confidencePct": confidence_pct,
        "stats": {
            "delayedPOs":        len(delayed_pos),
            "atRiskOutbound":    len(risky_out),
            "criticalSuppliers": len(overdue_suppliers),
            "immediateActions":  immediate_actions,
        },
        "criticalAlert": {
            "overdueSuppliers":    overdue_suppliers,
            "criticalSkuCount":    critical_sku_count,
            "atRiskOutboundCount": len(risky_out),
        },
        "recommendedActions": actions_list,
        "attentionItems":     attention_items,
    }


# ── GET /api/v1/supply-agent/inbound ──────────────────────────────────────────


@router.get("/inbound")
def get_inbound_orders(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    risk: Optional[str] = Query(None),
):
    from_d = _parse_d(from_) if isinstance(from_, str) else None
    to_d   = _parse_d(to)    if isinstance(to,    str) else None

    po    = check_supply_delays()
    today = datetime.today().date()

    # Supplier reliability scores from full history
    all_pos    = po["all_inbound"]
    sup_total  = Counter(p["supplier"] for p in all_pos)
    sup_ontime = Counter(
        p["supplier"] for p in all_pos
        if p.get("risk_level") != "High" and p.get("status") != "Delayed"
    )
    sup_scores = {
        s: round(sup_ontime.get(s, 0) / max(cnt, 1) * 100)
        for s, cnt in sup_total.items()
    }

    rows = []
    for p in all_pos:
        if not _in_range(p.get("order_date", ""), from_d, to_d):
            continue
        eta_str = p.get("eta", "")
        rows.append({
            "po":            p["po_number"],
            "supplier":      p["supplier"],
            "material":      p["material"],
            "status":        _PO_TRACK_STATUS.get(p["status"], "On Schedule"),
            "risk":          _RISK_MAP.get(p.get("risk_level", "Low"), "LOW"),
            "supplierScore": sup_scores.get(p["supplier"], 100),
            "arrivalDate":   _to_iso(eta_str),
            "overdueLabel":  _overdue_label(eta_str, today),
            "deliverySite":  p.get("delivery_site", ""),
        })

    if isinstance(status, str) and status:
        rows = [r for r in rows if r["status"] == status]
    if isinstance(risk, str) and risk:
        rows = [r for r in rows if r["risk"] == risk.upper()]

    # Sort: HIGH risk first, then earliest arrival date
    rows.sort(key=lambda r: (_RISK_ORDER.get(r["risk"], 3), r["arrivalDate"]))

    return {
        "total": len(rows),
        "items": rows,
    }


# ── GET /api/v1/supply-agent/outbound ─────────────────────────────────────────


@router.get("/outbound")
def get_outbound_orders(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    risk: Optional[str] = Query(None),
):
    from_d = _parse_d(from_) if isinstance(from_, str) else None
    to_d   = _parse_d(to)    if isinstance(to,    str) else None

    po    = check_supply_delays()
    today = datetime.today().date()

    rows = []
    for o in po["all_outbound"]:
        if not _in_range(o.get("order_date", ""), from_d, to_d):
            continue
        dispatch_risk = o.get("dispatch_risk", "Low")
        ship_str      = o.get("expected_ship_date", "")
        score         = max(5, min(100,
            _OUT_STATUS_BASE.get(o["status"], 50) - _RISK_PENALTY.get(dispatch_risk, 0)
        ))
        rows.append({
            "ord":              o["order_number"],
            "customer":         o["customer"],
            "material":         o["material"],
            "status":           _OUT_TRACK_STATUS.get(o["status"], "On Schedule"),
            "dispatchRisk":     _RISK_MAP.get(dispatch_risk, "LOW"),
            "fulfillmentScore": score,
            "shipDate":         _to_iso(ship_str),
            "overdueLabel":     _overdue_label(ship_str, today),
            "sourceSite":       o.get("source_site", ""),
        })

    if isinstance(status, str) and status:
        rows = [r for r in rows if r["status"] == status]
    if isinstance(risk, str) and risk:
        rows = [r for r in rows if r["dispatchRisk"] == risk.upper()]

    # Sort: HIGH dispatch risk first, then earliest ship date
    rows.sort(key=lambda r: (_RISK_ORDER.get(r["dispatchRisk"], 3), r["shipDate"]))

    return {
        "total": len(rows),
        "items": rows,
    }
