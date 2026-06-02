from fastapi import APIRouter, Query as _Query, Depends
from datetime import datetime, timedelta, date as _Date
from typing import Optional
from collections import Counter, defaultdict
import calendar as _calendar
from services.inventory_service import check_inventory_risks
from services.po_service import check_supply_delays
from services.rules_engine import get_recommendations
from database import get_db

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/kpis")
def get_kpis():
    inv = check_inventory_risks()
    po = check_supply_delays()
    rec = get_recommendations()

    inbound_total = po["total_inbound_orders"]
    inbound_delayed = po["inbound_delay_count"]
    outbound_total = len(po["all_outbound"])
    outbound_at_risk = len(po["risky_outbound"])
    sku_total = inv["total_sku_count"]
    on_time = inbound_total - inbound_delayed
    on_time_rate = round(on_time / inbound_total * 100) if inbound_total else 100
    actions_total = rec["open_action_count"]
    overdue = rec["overdue_count"]

    return {
        "critical_shortages": inv["critical_shortage_count"],
        "sku_total": sku_total,
        "inbound_delays": inbound_delayed,
        "inbound_total": inbound_total,
        "outbound_at_risk": outbound_at_risk,
        "outbound_total": outbound_total,
        "on_time_rate": on_time_rate,
        "on_time_count": on_time,
        "open_actions": actions_total,
        "overdue_actions": overdue,
        "actions_total": actions_total + overdue,
    }


@router.get("/heatmap")
def get_heatmap():
    inv = check_inventory_risks()
    return {"locations": inv["location_health"]}


@router.get("/inventory")
def get_inventory():
    inv = check_inventory_risks()
    return {
        "items": inv["all_items"],
        "stats": inv["status_counts"],
    }


@router.get("/actions")
def get_actions():
    rec = get_recommendations()
    return {"actions": rec["actions"]}


@router.get("/inbound")
def get_inbound():
    po = check_supply_delays()
    return {"orders": po["all_inbound"]}


@router.get("/outbound")
def get_outbound():
    po = check_supply_delays()
    return {"orders": po["all_outbound"]}


@router.get("/health-score")
def get_health_score():
    inv = check_inventory_risks()
    po  = check_supply_delays()
    rec = get_recommendations()

    # Score components (each out of 100, weighted)
    critical   = inv["critical_shortage_count"]
    at_risk    = inv["at_risk_sku_count"]
    delays     = po["inbound_delay_count"]
    overdue    = rec["overdue_count"]
    dos        = inv["days_of_supply_avg"]

    inv_score    = max(0, 100 - (critical * 20) - (at_risk * 5))
    delay_score  = max(0, 100 - (delays * 15))
    action_score = max(0, 100 - (overdue * 10))
    dos_score    = min(100, int(dos * 4)) if dos < 25 else 100

    score = int(inv_score * 0.4 + delay_score * 0.35 + action_score * 0.15 + dos_score * 0.1)
    score = max(0, min(100, score))

    if score >= 75:
        grade, color = "Healthy", "green"
    elif score >= 50:
        grade, color = "At Risk", "amber"
    else:
        grade, color = "Critical", "red"

    # "Do Nothing" forecast — time-bucketed consequences from live data
    today = datetime.today()
    forecast = []

    high_pos = sorted(
        [p for p in po["delayed_pos"] if p["risk_level"] == "High"],
        key=lambda p: p.get("eta") or "9999"
    )
    risky_out = po["risky_outbound"]

    for p in high_pos[:2]:
        eta_str = p.get("eta", "")
        try:
            eta_date = datetime.strptime(eta_str, "%Y-%m-%d")
            days_late = (today - eta_date).days
            bucket = "24h" if days_late <= 1 else "48h" if days_late <= 3 else "This week"
        except Exception:
            bucket = "This week"
        msg = f"PO {p['po_number']} from {p['supplier']} stays overdue"
        if p["affected_count"] > 0:
            customers = ", ".join(o["customer"] for o in p["affected_outbound"][:2])
            msg += f", blocking shipment to {customers}"
        forecast.append({"bucket": bucket, "message": msg, "severity": "critical"})

    for o in risky_out[:2]:
        ship_str = o.get("expected_ship_date", "")
        try:
            ship_date = datetime.strptime(ship_str, "%Y-%m-%d")
            days = (ship_date - today).days
            bucket = "24h" if days <= 1 else "48h" if days <= 3 else "This week"
        except Exception:
            bucket = "This week"
        forecast.append({
            "bucket": bucket,
            "message": f"{o['order_number']} to {o['customer']} ships short or misses date",
            "severity": "warning"
        })

    if not forecast:
        forecast.append({"bucket": "All clear", "message": "No immediate consequences if no action taken", "severity": "ok"})

    # Agent activity feed — synthetic log from what agents actually found
    feed = []
    now_label = "just now"
    if high_pos:
        feed.append({
            "agent": "Delay Agent",
            "icon": "🤖",
            "message": f"Flagged {len(high_pos)} overdue PO{'s' if len(high_pos)>1 else ''} — "
                       + ", ".join(p["po_number"] for p in high_pos[:3]),
            "time": now_label,
            "level": "critical",
        })
    if risky_out:
        feed.append({
            "agent": "Delay Agent",
            "icon": "🤖",
            "message": f"Detected {len(risky_out)} high dispatch-risk outbound order{'s' if len(risky_out)>1 else ''}",
            "time": now_label,
            "level": "warning",
        })
    loc_health = inv.get("location_health", {})
    critical_locs = [loc for loc, s in loc_health.items() if s == "Critical"]
    if critical_locs:
        feed.append({
            "agent": "Root Cause Agent",
            "icon": "🔍",
            "message": f"{'Critical' if critical > 0 else 'Low'} stock detected at {', '.join(critical_locs)}",
            "time": now_label,
            "level": "critical",
        })
    if rec["open_action_count"] > 0:
        feed.append({
            "agent": "Rules Engine",
            "icon": "⚙",
            "message": f"Generated {rec['open_action_count']} recommended action{'s' if rec['open_action_count']>1 else ''} — {rec['overdue_count']} overdue",
            "time": now_label,
            "level": "warning" if rec["overdue_count"] > 0 else "info",
        })
    if not feed:
        feed.append({"agent": "Supervisor", "icon": "✅", "message": "All systems normal — no issues flagged", "time": now_label, "level": "ok"})

    return {"score": score, "grade": grade, "color": color, "forecast": forecast, "agent_feed": feed}


# ── Overview Page Endpoints ────────────────────────────────────────────────────

@router.get("/overview/kpis")
def get_overview_kpis():
    """KPI summary in the shape expected by OverviewPage."""
    inv = check_inventory_risks()
    po = check_supply_delays()
    rec = get_recommendations()

    total = po["total_inbound_orders"]
    delayed = po["inbound_delay_count"]
    on_time = total - delayed
    on_time_rate = round(on_time / total * 100, 1) if total else 100.0

    # Top Performance Region — location with the highest average days-of-supply
    items = inv["all_items"]
    loc_dos: dict[str, list] = {}
    for item in items:
        loc_dos.setdefault(item["location"], []).append(item["days_of_supply"])
    top_region = max(
        loc_dos, key=lambda loc: sum(loc_dos[loc]) / len(loc_dos[loc])
    ) if loc_dos else "N/A"

    # Highest Selling Product — product_name with the greatest total daily_demand
    product_demand: dict[str, float] = {}
    for item in items:
        name = item.get("product_name") or item.get("sku", "Unknown")
        product_demand[name] = product_demand.get(name, 0) + item["daily_demand"]
    top_product = max(product_demand, key=product_demand.get) if product_demand else "N/A"

    return {
        "total_skus": inv["total_sku_count"],
        "sku_total": inv["total_sku_count"],
        "critical_shortages": inv["critical_shortage_count"],
        "inbound_delays": delayed,
        "inbound_total": total,
        "outbound_at_risk": len(po["risky_outbound"]),
        "outbound_total": len(po["all_outbound"]),
        "on_time_rate": on_time_rate,
        "on_time_count": on_time,
        "open_actions": rec["open_action_count"],
        "overdue_actions": rec["overdue_count"],
        "top_performance_region": top_region,
        "highest_selling_product": top_product,
    }


@router.get("/overview/delayed-inbound")
def get_overview_delayed_inbound():
    """Delayed / high-risk inbound POs with human-readable overdue label."""
    po = check_supply_delays()
    today = datetime.today()
    orders = []
    for p in po["delayed_pos"]:
        eta_raw = p.get("eta", "")
        eta_label = eta_raw
        try:
            eta_date = datetime.strptime(eta_raw, "%Y-%m-%d")
            days_late = (today - eta_date).days
            if days_late > 0:
                eta_label = f"{eta_raw} ({days_late}d overdue)"
            elif days_late == 0:
                eta_label = f"{eta_raw} (Today)"
        except Exception:
            pass
        orders.append({
            "po_number": p["po_number"],
            "supplier": p["supplier"],
            "material": p["material"],
            "status": p["status"],
            "risk_level": p["risk_level"],
            "eta": eta_label,
        })
    return {"orders": orders}


@router.get("/overview/outbound-at-risk")
def get_overview_outbound_at_risk():
    """High dispatch-risk outbound orders with human-readable ETA label."""
    po = check_supply_delays()
    today = datetime.today()
    orders = []
    for o in po["risky_outbound"]:
        ship_raw = o.get("expected_ship_date", "")
        eta_label = ship_raw
        try:
            ship_date = datetime.strptime(ship_raw, "%Y-%m-%d")
            days_diff = (today - ship_date).days
            if days_diff > 0:
                eta_label = f"{ship_raw} ({days_diff}d overdue)"
            elif days_diff == 0:
                eta_label = f"{ship_raw} (Today)"
        except Exception:
            pass
        orders.append({
            "order_number": o["order_number"],
            "customer": o["customer"],
            "material": o["material"],
            "status": o["status"],
            "risk_level": o["dispatch_risk"],
            "eta": eta_label,
        })
    return {"orders": orders}


@router.get("/overview/urgent-actions")
def get_overview_urgent_actions():
    """High-priority actions shaped for the OverviewPage action queue."""
    rec = get_recommendations()
    actions = []
    for a in rec["actions"]:
        if a.get("priority") != "High":
            continue
        # Determine the material field from product_name or material key
        material = a.get("material") or a.get("product_name", "")
        # Determine the location: supplier for inbound, customer for outbound, location for inventory
        if a.get("source") == "inbound":
            location = a.get("supplier", a.get("location", ""))
        elif a.get("source") == "outbound":
            location = a.get("customer", a.get("location", ""))
        else:
            location = a.get("location", "")
        # Build a human-readable recommendation
        issue = a.get("issue", "")
        suggested = a.get("suggested", "")
        recommendation = f"{suggested} — {issue}" if suggested and issue else suggested or issue
        actions.append({
            "id": f"act-{a['id']:03d}",
            "source": a.get("source", "").capitalize(),
            "material": material,
            "location": location,
            "priority": a["priority"],
            "recommendation": recommendation,
        })
    return {"actions": actions}


@router.get("/overview/critical-shortages")
def get_overview_critical_shortages():
    """Critical and low-stock inventory items shaped for the OverviewPage shortage table."""
    inv = check_inventory_risks()
    items = []
    for item in inv["at_risk_items"]:
        items.append({
            "sku": item["sku"],
            "product": item.get("product_name", ""),
            "location": item["location"],
            "stock_qty": item["stock_qty"],
            "days_of_supply": item["days_of_supply"],
        })
    return {"items": items}


@router.get("/overview/analytics")
def get_overview_analytics():
    """Computed analytics for all three OverviewPage sub-tabs."""
    from collections import Counter

    inv     = check_inventory_risks()
    po_data = check_supply_delays()

    # ── Inventory: Category Distribution ──────────────────────────────
    CATEGORY_KEYWORDS = {
        "Processors":     ["processor", "cpu", "epyc", "xeon", "core", "gpu", "tensor"],
        "Memory Modules": ["ddr", "dram", "memory", "module", "ram"],
        "Storage Ctrl":   ["storage", "ssd", "hdd", "controller", "nvme"],
        "Transceivers":   ["transceiver", "fiber", "cable", "sfp", "optic"],
    }
    CATEGORY_COLORS = {
        "Processors":     "#0073e6",
        "Memory Modules": "#008560",
        "Storage Ctrl":   "#C05400",
        "Transceivers":   "#C22026",
        "Other":          "#94a3b8",
    }
    category_counts: dict[str, int] = {k: 0 for k in CATEGORY_KEYWORDS}
    category_counts["Other"] = 0
    for item in inv["all_items"]:
        name = item.get("product_name", "").lower()
        matched = False
        for cat, kws in CATEGORY_KEYWORDS.items():
            if any(kw in name for kw in kws):
                category_counts[cat] += 1
                matched = True
                break
        if not matched:
            category_counts["Other"] += 1
    total_items = len(inv["all_items"]) or 1
    category_distribution = [
        {
            "category": cat,
            "count": cnt,
            "pct": round(cnt / total_items * 100),
            "color": CATEGORY_COLORS.get(cat, "#94a3b8"),
        }
        for cat, cnt in category_counts.items()
        if cnt > 0
    ]

    # ── Inventory: Region-wise shortage counts ─────────────────────────
    region_shortage: dict[str, int] = {}
    for item in inv["all_items"]:
        if item["risk_level"] in ("critical", "low_stock"):
            region_shortage[item["location"]] = region_shortage.get(item["location"], 0) + 1
    region_shortages = sorted(
        [{"region": loc, "shortages": cnt} for loc, cnt in region_shortage.items()],
        key=lambda x: x["shortages"],
        reverse=True,
    )

    # ── Inbound: Supplier frequency & on-time rate ─────────────────────
    all_pos = po_data["all_inbound"]
    supplier_total = Counter(p["supplier"] for p in all_pos)
    supplier_delayed = Counter(
        p["supplier"] for p in all_pos
        if p.get("risk_level") == "High" or p.get("status") == "Delayed"
    )
    total_suppliers = len(supplier_total)
    most_frequent_supplier = supplier_total.most_common(1)[0][0] if supplier_total else "N/A"
    max_sup_count = max(supplier_total.values(), default=1)
    supplier_frequency = [
        {
            "supplier": sup,
            "order_count": cnt,
            "pct": round(cnt / max_sup_count * 100),
            "on_time_pct": round((1 - supplier_delayed.get(sup, 0) / cnt) * 100),
        }
        for sup, cnt in supplier_total.most_common(5)
    ]

    # ── Outbound: Customer frequency & risk ────────────────────────────
    all_out = po_data["all_outbound"]
    customer_total = Counter(o["customer"] for o in all_out)
    customer_high_risk = Counter(
        o["customer"] for o in all_out if o.get("dispatch_risk") == "High"
    )
    total_customers = len(customer_total)
    unique_skus_demanded = len(set(o["material"] for o in all_out))
    max_cust_count = max(customer_total.values(), default=1)
    customer_metrics = [
        {
            "customer": cust,
            "order_count": cnt,
            "pct": round(cnt / max_cust_count * 100),
            "high_risk_count": customer_high_risk.get(cust, 0),
        }
        for cust, cnt in customer_total.most_common(5)
    ]

    # ── Inbound: PO Status Distribution ──────────────────────────────────
    STATUS_COLORS = {
        "Delivered":     "#008560",
        "In Transit":    "#0073e6",
        "Arriving Soon": "#C05400",
        "Shipped":       "#8b5cf6",
        "Delayed":       "#C22026",
        "Ordered":       "#64748b",
        "Pending":       "#94a3b8",
    }
    status_counts = Counter(p["status"] for p in all_pos)
    total_po = len(all_pos) or 1
    po_status_distribution = [
        {
            "status": status,
            "count": cnt,
            "pct": round(cnt / total_po * 100),
            "color": STATUS_COLORS.get(status, "#94a3b8"),
        }
        for status, cnt in sorted(status_counts.items(), key=lambda x: -x[1])
        if cnt > 0
    ]

    return {
        "inventory": {
            "category_distribution": category_distribution,
            "region_shortages": region_shortages,
        },
        "inbound": {
            "total_suppliers": total_suppliers,
            "most_frequent_supplier": most_frequent_supplier,
            "supplier_frequency": supplier_frequency,
            "po_status_distribution": po_status_distribution,
        },
        "outbound": {
            "total_customers": total_customers,
            "unique_skus_demanded": unique_skus_demanded,
            "customer_metrics": customer_metrics,
        },
    }


# ═══════════════════════════════════════════════════════════════════════════════
# v1 Dashboard API  (/api/v1/dashboard/*)
# Shapes match the TypeScript dashboard.types.ts contracts exactly.
# ═══════════════════════════════════════════════════════════════════════════════

router_v1 = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard-v1"])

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


# SKU-prefix → (display name, hex colour)
_SKU_CATS: dict[str, tuple[str, str]] = {
    "GPU":  ("GPU Accelerators", "#9c27b0"),
    "CPU":  ("Processors",       "#1e88e5"),
    "SRV":  ("Servers",          "#00acc1"),
    "RAM":  ("Memory Modules",   "#43a047"),
    "MEM":  ("Memory Modules",   "#43a047"),
    "NVMe": ("Storage",          "#fb8c00"),
    "SSD":  ("Storage",          "#fb8c00"),
    "HDD":  ("Storage",          "#fb8c00"),
    "TAPE": ("Storage",          "#fb8c00"),
    "RAID": ("Storage",          "#fb8c00"),
    "NIC":  ("Network Adapters", "#e53935"),
    "IB":   ("Network Adapters", "#e53935"),
    "FC":   ("Network Adapters", "#e53935"),
    "SW":   ("Network Switches", "#29b6f6"),
    "SFP":  ("Transceivers",     "#ef6c00"),
    "CBL":  ("Transceivers",     "#ef6c00"),
}
_OTHER_CAT = ("Other", "#78909c")


def _sku_category(sku: str) -> tuple[str, str]:
    for prefix, cat in _SKU_CATS.items():
        if sku.upper().startswith(prefix.upper()):
            return cat
    return _OTHER_CAT


# India map SVG pin positions (% of viewBox width / height)
_REGION_XY: dict[str, tuple[int, int]] = {
    "Delhi":     (48, 22),
    "Noida":     (51, 24),
    "Ahmedabad": (30, 40),
    "Kolkata":   (68, 48),
    "Mumbai":    (35, 55),
    "Pune":      (37, 60),
    "Hyderabad": (50, 65),
    "Bangalore": (45, 78),
    "Chennai":   (54, 78),
}

_HEALTH_COLORS = {
    "Critical":  "#e53935",
    "Low Stock": "#fb8c00",
    "Healthy":   "#43a047",
}

_PO_STATUS_COLORS = {
    "Delivered":     "#43a047",
    "Delayed":       "#e53935",
    "Ordered":       "#1e88e5",
    "In Transit":    "#29b6f6",
    "Shipped":       "#7e57c2",
    "Arriving Soon": "#ffa726",
    "Pending":       "#90a4ae",
}
_PO_STATUS_ORDER = [
    "Delivered", "Delayed", "Ordered", "In Transit",
    "Shipped", "Arriving Soon", "Pending",
]

_OUT_STATUS_COLORS = {
    "Delivered":        "#43a047",
    "Shipped":          "#7e57c2",
    "Ready for Pickup": "#29b6f6",
    "Packing":          "#26a69a",
    "Scheduled":        "#1e88e5",
    "Processing":       "#ffa726",
    "Delayed":          "#e53935",
    "On Hold":          "#ef5350",
}
_OUT_STATUS_ORDER = [
    "Delivered", "Shipped", "Ready for Pickup", "Packing",
    "Scheduled", "Processing", "Delayed", "On Hold",
]

# ── GET /api/v1/dashboard/summary ─────────────────────────────────────────────


@router_v1.get("/summary")
def get_v1_summary(
    from_: Optional[str] = _Query(None, alias="from"),
    to: Optional[str] = _Query(None),
):
    from_d = _parse_d(from_) if from_ else None
    to_d   = _parse_d(to)    if to    else None

    inv = check_inventory_risks()
    po  = check_supply_delays()
    rec = get_recommendations()

    filtered_pos = [
        p for p in po["all_inbound"]
        if _in_range(p.get("order_date", ""), from_d, to_d)
    ]
    filtered_out = [
        o for o in po["all_outbound"]
        if _in_range(o.get("order_date", ""), from_d, to_d)
    ]
    delayed_count = sum(
        1 for p in filtered_pos
        if p.get("risk_level") == "High" or p.get("status") == "Delayed"
    )
    at_risk_out = sum(1 for o in filtered_out if o.get("dispatch_risk") == "High")

    return {
        "criticalShortages": {
            "count": inv["critical_shortage_count"],
            "total": inv["total_sku_count"],
        },
        "inboundDelays": {
            "count": delayed_count,
            "total": len(filtered_pos),
        },
        "outboundAtRisk": {
            "count": at_risk_out,
            "total": len(filtered_out),
        },
        "openActions": {
            "count": rec["open_action_count"],
            "overdue": rec["overdue_count"],
        },
    }


# ── GET /api/v1/dashboard/inventory-insights ──────────────────────────────────


@router_v1.get("/inventory-insights")
def get_v1_inventory_insights(
    from_: Optional[str] = _Query(None, alias="from"),
    to: Optional[str] = _Query(None),
    db=Depends(get_db),
):
    inv = check_inventory_risks()
    po  = check_supply_delays()

    all_items    = inv["all_items"]
    all_outbound = po["all_outbound"]

    # ── KPI cards ───────────────────────────────────────────────────────────
    total_active_skus = inv["total_sku_count"]

    # Top Performance Region: location with highest average days-of-supply
    loc_dos: dict[str, list] = {}
    for item in all_items:
        loc_dos.setdefault(item["location"], []).append(item["days_of_supply"])
    top_region = (
        max(loc_dos, key=lambda l: sum(loc_dos[l]) / len(loc_dos[l]))
        if loc_dos else "—"
    )

    # Highest Selling Product: material with highest total outbound_cost
    product_cost: dict[str, float] = defaultdict(float)
    for o in all_outbound:
        product_cost[o["material"]] += o.get("outbound_cost", 0.0)
    top_sku = max(product_cost, key=product_cost.get, default="—")
    sku_name_map = {i["sku"]: i.get("product_name", i["sku"]) for i in all_items}
    highest_selling = sku_name_map.get(top_sku, top_sku)

    # Buffer Index: average days-of-supply relative to 30-day healthy target
    avg_dos      = inv["days_of_supply_avg"]
    buffer_ratio = round(avg_dos / 30, 1)
    buffer_healthy = buffer_ratio >= 1.0
    buffer_label   = f"{'Optimal' if buffer_healthy else 'Thin'} ({buffer_ratio}x)"

    # ── Category distribution ────────────────────────────────────────────────
    cat_counts: Counter = Counter()
    cat_colors: dict[str, str] = {}
    for item in all_items:
        cat_name, cat_color = _sku_category(item["sku"])
        cat_counts[cat_name] += 1
        cat_colors[cat_name] = cat_color
    total_items = len(all_items) or 1
    category_distribution = [
        {
            "name":  cat,
            "skus":  count,
            "pct":   round(count / total_items * 100),
            "color": cat_colors[cat],
        }
        for cat, count in sorted(cat_counts.items(), key=lambda x: -x[1])
    ]

    # ── Quarterly demand (outbound_cost summed per quarter of 2026) ──────────
    quarter_cost: dict[str, float] = defaultdict(float)
    for o in all_outbound:
        d = _parse_d(o.get("order_date", ""))
        if d:
            qkey = f"Q{(d.month - 1) // 3 + 1} {d.year}"
            quarter_cost[qkey] += o.get("outbound_cost", 0.0)

    q_defs = [
        ("Q1 2026", "Q1 (JAN–MAR)"),
        ("Q2 2026", "Q2 (APR–JUN)"),
        ("Q3 2026", "Q3 (JUL–SEP)"),
        ("Q4 2026", "Q4 (OCT–DEC)"),
    ]
    raw_vals = [quarter_cost.get(k, 0.0) for k, _ in q_defs]
    max_val  = max(raw_vals) if max(raw_vals) > 0 else 1.0
    quarterly_demand = [
        {"label": lbl, "demand": round(v / max_val * 100)}
        for (_, lbl), v in zip(q_defs, raw_vals)
    ]

    # -- Region pins: lat/lng from Site table ----------------------------------
    from models import Site
    site_coords = {s.name: (s.latitude, s.longitude) for s in db.query(Site).all()}

    loc_health    = inv["location_health"]
    loc_critical: Counter = Counter(i["location"] for i in inv["critical_items"])
    region_pins = [
        {
            "label": loc,
            "lat":   site_coords[loc][0],
            "lng":   site_coords[loc][1],
            "color": _HEALTH_COLORS.get(loc_health.get(loc, "Healthy"), "#43a047"),
            "count": loc_critical.get(loc, 0),
        }
        for loc in loc_health
        if loc in site_coords
    ]

    # ── Quarterly forecast: driven by historical outbound sales per category ──
    cat_risk: dict[str, dict] = defaultdict(lambda: {"critical": 0, "low_stock": 0, "total": 0})
    for item in all_items:
        cat_name, _ = _sku_category(item["sku"])
        cat_risk[cat_name]["total"] += 1
        if item["risk_level"] == "critical":
            cat_risk[cat_name]["critical"] += 1
        elif item["risk_level"] == "low_stock":
            cat_risk[cat_name]["low_stock"] += 1

    # Sum outbound_cost per category per quarter from actual order history
    cat_quarter_cost: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for o in all_outbound:
        d = _parse_d(o.get("order_date", ""))
        if d:
            qkey = f"Q{(d.month - 1) // 3 + 1} {d.year}"
            c_name, _ = _sku_category(o["material"])
            cat_quarter_cost[c_name][qkey] += o.get("outbound_cost", 0.0)

    def _cat_status(cat: str) -> str:
        r = cat_risk.get(cat, {"critical": 0, "low_stock": 0, "total": 1})
        t = r["total"] or 1
        if r["critical"] / t > 0.25:
            return "At Risk"
        if r["low_stock"] / t > 0.30:
            return "Tight"
        return "Stable"

    def _demand_label(cost: float, cat_max: float) -> str:
        """Map a quarter's sales cost to a demand status label."""
        if cat_max == 0 or cost == 0:
            return "No Orders"
        r = cost / cat_max
        if r >= 0.70:
            return "Peak Demand"
        if r >= 0.40:
            return "High Demand"
        if r >= 0.15:
            return "Moderate"
        return "Low Volume"

    def _project_label(trend: str, inv_status: str, offset: int) -> str:
        """Project a future quarter label from sales trend + inventory health.
        offset 0 = Q3 (near-future), offset 1 = Q4 (far-future).
        """
        if inv_status == "At Risk":
            return "Shortage Risk" if offset == 0 else "Recovering"
        if inv_status == "Tight":
            return "High Demand"   if offset == 0 else "Restocked"
        # Stable inventory
        if trend == "growing":
            return "Rising Demand" if offset == 0 else "Peak Demand"
        if trend == "declining":
            return "Stabilizing"   if offset == 0 else "Steady"
        return "Stable"

    top_cats = [c for c, _ in sorted(cat_counts.items(), key=lambda x: -x[1])[:5]]
    quarterly_forecast = []
    for cat in top_cats:
        q_costs   = cat_quarter_cost.get(cat, {})
        q1_cost   = q_costs.get("Q1 2026", 0.0)
        q2_cost   = q_costs.get("Q2 2026", 0.0)
        cat_max   = max(q1_cost, q2_cost, 0.01)
        # Use Q4 2025 as baseline when Q1 2026 has no orders
        q1_base   = q1_cost if q1_cost > 0 else q_costs.get("Q4 2025", 0.0)
        if q1_base == 0:
            trend = "flat"
        elif q2_cost > q1_base * 1.15:
            trend = "growing"
        elif q2_cost < q1_base * 0.85:
            trend = "declining"
        else:
            trend = "flat"
        inv_status = _cat_status(cat)
        quarterly_forecast.append({
            "category": cat,
            "q1": _demand_label(q1_cost, cat_max),
            "q2": _demand_label(q2_cost, cat_max),
            "q3": _project_label(trend, inv_status, 0),
            "q4": _project_label(trend, inv_status, 1),
        })

    return {
        "totalActiveSkus":      total_active_skus,
        "topPerformanceRegion": top_region,
        "highestSellingProduct": highest_selling,
        "bufferIndexLabel":     buffer_label,
        "bufferIndexHealthy":   buffer_healthy,
        "categoryDistribution": category_distribution,
        "quarterlyDemand":      quarterly_demand,
        "regionPins":           region_pins,
        "quarterlyForecast":    quarterly_forecast,
    }


# ── GET /api/v1/dashboard/inbound ─────────────────────────────────────────────


@router_v1.get("/inbound")
def get_v1_inbound(
    from_: Optional[str] = _Query(None, alias="from"),
    to: Optional[str] = _Query(None),
):
    from_d = _parse_d(from_) if from_ else None
    to_d   = _parse_d(to)    if to    else None

    po = check_supply_delays()
    filtered = [
        p for p in po["all_inbound"]
        if _in_range(p.get("order_date", ""), from_d, to_d)
    ]
    total_pos = len(filtered)

    sup_orders:  Counter = Counter(p["supplier"] for p in filtered)
    sup_on_time: Counter = Counter(
        p["supplier"] for p in filtered
        if p.get("risk_level") != "High" and p.get("status") != "Delayed"
    )
    total_suppliers = len(sup_orders)
    most_frequent   = sup_orders.most_common(1)[0][0] if sup_orders else "—"
    on_time_total   = sum(sup_on_time.values())
    on_time_pct     = round(on_time_total / total_pos * 100, 1) if total_pos else 100.0

    supplier_list = [
        {
            "name":      s,
            "orders":    sup_orders[s],
            "onTimePct": round(sup_on_time.get(s, 0) / sup_orders[s] * 100),
        }
        for s, _ in sup_orders.most_common()
    ]

    # PO pipeline status breakdown
    status_counts: Counter = Counter(p["status"] for p in filtered)
    seen: set = set()
    po_pipeline = []
    for status in _PO_STATUS_ORDER:
        cnt = status_counts.get(status, 0)
        if cnt > 0:
            po_pipeline.append({
                "label": status,
                "count": cnt,
                "pct":   round(cnt / total_pos * 100) if total_pos else 0,
                "color": _PO_STATUS_COLORS.get(status, "#90a4ae"),
            })
            seen.add(status)
    for status, cnt in status_counts.items():
        if status not in seen and cnt > 0:
            po_pipeline.append({
                "label": status,
                "count": cnt,
                "pct":   round(cnt / total_pos * 100) if total_pos else 0,
                "color": _PO_STATUS_COLORS.get(status, "#90a4ae"),
            })

    return {
        "totalSuppliers":        total_suppliers,
        "activeInboundPOs":      total_pos,
        "onTimePerformancePct":  on_time_pct,
        "mostFrequentSupplier":  most_frequent,
        "suppliers":             supplier_list,
        "poPipeline":            po_pipeline,
    }


# ── GET /api/v1/dashboard/outbound ────────────────────────────────────────────


@router_v1.get("/outbound")
def get_v1_outbound(
    from_: Optional[str] = _Query(None, alias="from"),
    to: Optional[str] = _Query(None),
):
    from_d = _parse_d(from_) if from_ else None
    to_d   = _parse_d(to)    if to    else None

    po = check_supply_delays()
    filtered = [
        o for o in po["all_outbound"]
        if _in_range(o.get("order_date", ""), from_d, to_d)
    ]
    total_orders     = len(filtered)
    active_customers = len({o["customer"] for o in filtered})
    unique_skus      = len({o["material"] for o in filtered})
    at_risk          = sum(1 for o in filtered if o.get("dispatch_risk") == "High")

    # Per-customer aggregation
    cust_orders: dict[str, list] = defaultdict(list)
    for o in filtered:
        cust_orders[o["customer"]].append(o)

    def _risk_theme(n: int) -> tuple[str, str, str]:
        if n == 0:
            return "#2e7d32", "#e8f5e9", "#43a047"
        if n == 1:
            return "#e65100", "#fff3e0", "#fb8c00"
        return "#b71c1c", "#ffebee", "#e53935"

    customer_list = []
    for cust, orders in sorted(cust_orders.items(), key=lambda x: -len(x[1])):
        at_risk_cnt = sum(1 for o in orders if o.get("dispatch_risk") == "High")
        delivered   = sum(1 for o in orders if o.get("status") == "Delivered")
        progress    = round(delivered / len(orders) * 100) if orders else 100
        rc, rbg, bc = _risk_theme(at_risk_cnt)
        customer_list.append({
            "name":      cust,
            "orders":    len(orders),
            "riskLabel": "Healthy" if at_risk_cnt == 0 else f"{at_risk_cnt} At-Risk",
            "riskColor": rc,
            "riskBg":    rbg,
            "color":     bc,
            "progress":  progress,
        })

    # Outbound status breakdown (same shape as poPipeline)
    status_counts: Counter = Counter(o.get("status", "Processing") for o in filtered)
    total_orders_for_pct = sum(status_counts.values()) or 1
    weekly_shipments = [
        {
            "label": status,
            "count": status_counts[status],
            "pct":   round(status_counts[status] / total_orders_for_pct * 100),
            "color": _OUT_STATUS_COLORS.get(status, "#90a4ae"),
        }
        for status in _OUT_STATUS_ORDER
        if status_counts.get(status, 0) > 0
    ]

    return {
        "activeCustomers":    active_customers,
        "outboundDispatches": total_orders,
        "uniqueSkusDemanded": unique_skus,
        "atRiskBacklogs":     at_risk,
        "customers":          customer_list[:5],
        "dispatchStatusBreakdown": weekly_shipments,
    }

