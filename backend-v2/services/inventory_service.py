from database import SessionLocal
from models import Inventory


def _dos(stock_qty: float, daily_demand: float) -> float:
    if daily_demand <= 0:
        return 999.0
    return round(stock_qty / daily_demand, 1)


def _classify(dos: float, stock_qty: float, reorder_point: float) -> str:
    if dos < 5:
        return "critical"
    if dos < 15:
        return "low_stock"
    if dos > 45:
        return "excess"
    return "healthy"


def check_inventory_risks() -> dict:
    """
    Scan all SKUs. Return risk breakdown, at-risk items, and location-level health.
    Called by the Supervisor Agent as a tool.
    """
    db = SessionLocal()
    try:
        items = db.query(Inventory).all()
        result_items = []
        location_buckets: dict[str, list] = {}

        for item in items:
            dos = _dos(item.stock_qty, item.daily_demand)
            risk = _classify(dos, item.stock_qty, item.reorder_point)
            record = {
                "sku": item.sku,
                "product_name": item.product_name or "",
                "location": item.location,
                "stock_qty": item.stock_qty,
                "daily_demand": item.daily_demand,
                "days_of_supply": dos,
                "risk_level": risk,
            }
            result_items.append(record)
            location_buckets.setdefault(item.location, []).append(dos)

        at_risk = [r for r in result_items if r["risk_level"] in ("critical", "low_stock")]
        critical = [r for r in result_items if r["risk_level"] == "critical"]

        avg_dos = round(
            sum(r["days_of_supply"] for r in result_items) / len(result_items), 1
        ) if result_items else 0

        # Location-level health: worst SKU in each location determines label
        location_health = {}
        for loc, dos_list in location_buckets.items():
            worst_dos = min(dos_list)
            if worst_dos < 5:
                location_health[loc] = "Critical"
            elif worst_dos < 10:
                location_health[loc] = "Low Stock"
            else:
                location_health[loc] = "Healthy"

        healthy = [r for r in result_items if r["risk_level"] == "healthy"]
        excess  = [r for r in result_items if r["risk_level"] == "excess"]

        return {
            "at_risk_sku_count": len(at_risk),
            "critical_shortage_count": len(critical),
            "days_of_supply_avg": avg_dos,
            "location_health": location_health,
            "at_risk_items": at_risk,
            "critical_items": critical,
            "total_sku_count": len(items),
            "all_items": result_items,
            "status_counts": {
                "critical": len(critical),
                "low_stock": len([r for r in result_items if r["risk_level"] == "low_stock"]),
                "healthy": len(healthy),
                "excess": len(excess),
                "total": len(items),
            },
        }
    finally:
        db.close()


def get_kpi_inventory() -> dict:
    """Return KPI numbers used directly by the dashboard endpoint."""
    return check_inventory_risks()
