from fastapi import APIRouter, Query
from typing import Optional
from datetime import datetime, date as _Date

from services.inventory_service import check_inventory_risks
from services.po_service import check_supply_delays

router = APIRouter(prefix="/api/v1/inventory", tags=["inventory-v1"])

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


def _in_range(d_str: str, from_d: Optional[_Date], to_d: Optional[_Date]) -> bool:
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


# risk_level → SkuStatus
_STATUS_MAP = {
    "critical":  "CRITICAL",
    "low_stock": "LOW STOCK",
    "healthy":   "HEALTHY",
    "excess":    "EXCESS",
}

# SkuStatus severity (lower = worse)
_SEVERITY = {"CRITICAL": 0, "LOW STOCK": 1, "HEALTHY": 2, "EXCESS": 3}

# SKU prefix → heatmap category column
_SKU_CAT_MAP: list[tuple[str, str]] = [
    ("GPU",  "GPU"),
    ("CPU",  "CPU"),
    ("SRV",  "Server"),
    ("NVMe", "Storage"),
    ("SSD",  "Storage"),
    ("HDD",  "Storage"),
    ("TAPE", "Storage"),
    ("RAID", "Storage"),
    ("RAM",  "Memory"),
    ("MEM",  "Memory"),
    ("NIC",  "Networking"),
    ("IB",   "Networking"),
    ("FC",   "Networking"),
    ("SW",   "Networking"),
    ("SFP",  "Networking"),
    ("CBL",  "Networking"),
    ("KVM",  "Networking"),
]

_HEATMAP_CATS = ["GPU", "CPU", "Server", "Storage", "Memory", "Networking"]


def _sku_heatmap_cat(sku: str) -> str:
    upper = sku.upper()
    for prefix, cat in _SKU_CAT_MAP:
        if upper.startswith(prefix):
            return cat
    return "Other"


# ── GET /api/v1/inventory/summary ─────────────────────────────────────────────


@router.get("/summary")
def get_inventory_summary(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
):
    """
    Returns the four status-card counts shown at the top of the inventory page.
    """
    inv = check_inventory_risks()
    sc    = inv["status_counts"]
    total = inv["total_sku_count"]

    return {
        "totalSkus": total,
        "statusCounts": {
            "CRITICAL":  {"count": sc["critical"],  "total": total},
            "LOW STOCK": {"count": sc["low_stock"],  "total": total},
            "HEALTHY":   {"count": sc["healthy"],    "total": total},
            "EXCESS":    {"count": sc["excess"],     "total": total},
        },
    }


# ── GET /api/v1/inventory/skus ────────────────────────────────────────────────


@router.get("/skus")
def get_skus(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
):
    """
    Returns a paginated, searchable list of SKU rows for the inventory table.
    """
    inv = check_inventory_risks()

    rows = [
        {
            "sku":          item["sku"],
            "product":      item.get("product_name", ""),
            "location":     item["location"],
            "stockQty":     item["stock_qty"],
            "dailyDemand":  f"{item['daily_demand']}/day",
            "daysOfSupply": item["days_of_supply"],
            "status":       _STATUS_MAP.get(item["risk_level"], "HEALTHY"),
        }
        for item in inv["all_items"]
    ]

    # Free-text search across sku, product, location
    if isinstance(search, str) and search:
        q = search.lower()
        rows = [
            r for r in rows
            if q in r["sku"].lower()
            or q in r["product"].lower()
            or q in r["location"].lower()
        ]

    # Status filter
    if isinstance(status, str) and status:
        rows = [r for r in rows if r["status"] == status.upper()]

    # Sort: worst status first, then by days-of-supply ascending
    rows.sort(key=lambda r: (_SEVERITY.get(r["status"], 4), r["daysOfSupply"]))

    return {
        "total": len(rows),
        "items": rows,
    }


# ── GET /api/v1/inventory/ai-analysis ────────────────────────────────────────


@router.get("/ai-analysis")
def get_ai_analysis(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
):
    """
    Returns the AI Analysis panel: root cause narrative, confidence score,
    affected entities, and ranked remediation actions.
    """
    from_d = _parse_d(from_) if isinstance(from_, str) else None
    to_d   = _parse_d(to)    if isinstance(to,    str) else None

    inv = check_inventory_risks()
    po  = check_supply_delays()

    all_items      = inv["all_items"]
    critical_items = inv["critical_items"]

    # Affected locations: any location with at least one critical SKU
    affected_locations = sorted({i["location"] for i in critical_items})

    # Affected suppliers: delayed POs (filtered by date range if provided)
    delayed_pos = po["delayed_pos"]
    if from_d or to_d:
        delayed_pos = [
            p for p in delayed_pos
            if _in_range(p.get("order_date", ""), from_d, to_d)
        ]
    affected_suppliers = sorted({p["supplier"] for p in delayed_pos})

    # Blocked customers: from risky outbound orders + delayed PO impact chain
    risky_out = po["risky_outbound"]
    if from_d or to_d:
        risky_out = [
            o for o in risky_out
            if _in_range(o.get("order_date", ""), from_d, to_d)
        ]
    blocked_customers = sorted(
        {o["customer"] for o in risky_out}
        | {o["customer"] for p in delayed_pos for o in p.get("affected_outbound", [])}
    )

    # Resolvable today: critical SKUs where the same SKU has healthy/excess
    # stock at a different location → internal reallocation is possible
    donor_skus = {
        i["sku"] for i in all_items
        if i["risk_level"] in ("healthy", "excess")
    }
    critical_skus = {i["sku"] for i in critical_items}
    resolvable_today = len(critical_skus & donor_skus)

    # Confidence score: 90 base + up to 7 points from confirmed supplier signals
    confidence_pct = min(98, 90 + min(7, len(affected_suppliers) * 2))

    # Root-cause narrative
    n_crit  = len(critical_items)
    loc_str = ", ".join(affected_locations[:5])
    if len(affected_locations) > 5:
        loc_str += f" and {len(affected_locations) - 5} more"
    sup_str = ", ".join(affected_suppliers[:3]) if affected_suppliers else None

    if sup_str:
        root_cause = (
            f"Supplier-side delays from {sup_str} are starving critical SKUs at "
            f"{loc_str}. {n_crit} inventory lines have dropped below minimum "
            f"safety thresholds. {resolvable_today} of these shortages can be "
            f"resolved today via internal stock reallocation."
            + (
                f" Customer fulfilment is at risk for "
                f"{', '.join(blocked_customers[:2])}."
                if blocked_customers else ""
            )
        )
    else:
        root_cause = (
            f"{n_crit} inventory lines have dropped below minimum safety thresholds "
            f"at {loc_str}. {resolvable_today} of these shortages can be resolved "
            f"today via internal stock reallocation from healthier sites."
        )

    # Recommended actions from critical items, sorted by urgency (lowest DOS first)
    sorted_critical = sorted(critical_items, key=lambda i: i["days_of_supply"])

    # Map SKU → donor locations for transfer suggestions
    donor_map: dict[str, list[str]] = {}
    for item in all_items:
        if item["risk_level"] in ("healthy", "excess"):
            donor_map.setdefault(item["sku"], []).append(item["location"])

    recommended_actions = []
    for item in sorted_critical[:8]:
        dos = item["days_of_supply"]
        subtitle = (
            "Stockout in 0 days"
            if dos <= 0
            else f"Stockout in {int(dos)} day{'s' if int(dos) != 1 else ''}"
        )
        donors = donor_map.get(item["sku"], [])
        label = (
            f"Transfer {item['sku']} from {donors[0]} to {item['location']}"
            if donors
            else f"Expedite PO for {item['sku']} to {item['location']}"
        )
        recommended_actions.append({
            "sku":      item["sku"],
            "priority": "HIGH",
            "label":    label,
            "subtitle": subtitle,
        })

    return {
        "confidencePct":      confidence_pct,
        "rootCause":          root_cause,
        "affectedSuppliers":  affected_suppliers,
        "affectedLocations":  affected_locations,
        "blockedCustomers":   blocked_customers,
        "resolvableToday":    resolvable_today,
        "recommendedActions": recommended_actions,
    }


# ── GET /api/v1/inventory/heatmap ─────────────────────────────────────────────


@router.get("/heatmap")
def get_heatmap(
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = Query(None),
):
    """
    Returns location-level health status and the full Location × Category
    matrix for the inventory heatmap card.
    """
    inv = check_inventory_risks()

    # Build (location, category) → worst SkuStatus
    loc_cat: dict[tuple[str, str], str] = {}
    for item in inv["all_items"]:
        cat    = _sku_heatmap_cat(item["sku"])
        if cat not in _HEATMAP_CATS:
            continue
        loc    = item["location"]
        status = _STATUS_MAP.get(item["risk_level"], "HEALTHY")
        key    = (loc, cat)
        if key not in loc_cat or _SEVERITY[status] < _SEVERITY[loc_cat[key]]:
            loc_cat[key] = status

    # All locations that appear in inventory
    all_locations = sorted({i["location"] for i in inv["all_items"]})

    # Per-location worst status (across all categories present)
    def _worst(loc: str) -> str:
        statuses = [loc_cat[(loc, cat)] for cat in _HEATMAP_CATS if (loc, cat) in loc_cat]
        return min(statuses, key=lambda s: _SEVERITY[s]) if statuses else "HEALTHY"

    # Sort locations: critical first
    sorted_locs = sorted(all_locations, key=lambda l: _SEVERITY[_worst(l)])

    locations = [{"name": loc, "status": _worst(loc)} for loc in sorted_locs]

    matrix = [
        {
            "location": loc,
            "values": [
                loc_cat.get((loc, cat), "HEALTHY")
                for cat in _HEATMAP_CATS
            ],
        }
        for loc in sorted_locs
    ]

    return {
        "locations":  locations,
        "categories": _HEATMAP_CATS,
        "matrix":     matrix,
    }
