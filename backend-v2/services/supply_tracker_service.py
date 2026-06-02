"""
Supply Tracker Service
All connection data is derived live from the SQLAlchemy database.
No static node definitions or scenario presets remain.
"""
from typing import Optional
from collections import defaultdict

# -- Scenario presets (filter views, no static node data) ----------------------

SCENARIOS = [
    {"id": "overview",  "title": "Full Supply Chain Overview"},
    {"id": "inbound",   "title": "Inbound Purchase Orders"},
    {"id": "outbound",  "title": "Outbound Customer Orders"},
    {"id": "atRisk",    "title": "Delayed & High-Risk Flows"},
]

_SCENARIO_IDS = {s["id"] for s in SCENARIOS}


# -- Transport mode helper ------------------------------------------------------

def _mode(country: str) -> str:
    c = country.lower()
    if c == "india":
        return "road"
    if c in ("united states", "south korea"):
        return "air"
    return "ocean"


# -- Public API -----------------------------------------------------------------


def get_scenarios() -> dict:
    """Return the list of available scenario presets."""
    return {"scenarios": SCENARIOS}


def get_connections(
    db,
    scenario_id: str = "overview",
    flow_type: Optional[str] = None,
    node_role: Optional[str] = None,
    node: Optional[str] = None,
) -> dict:
    """
    Build supply-chain flow connections from the live SQLAlchemy database.

    scenario_id controls which subset is included:
      overview  - all inbound + outbound (default)
      inbound   - purchase-order flows only
      outbound  - outbound-order flows only
      atRisk    - delayed POs and high-risk outbound orders only

    Additional filters (flow_type, node_role, node) are applied on top.
    Unknown scenario IDs fall back to "overview".
    """
    from models import (
        PurchaseOrder, OutboundOrder, Inventory,
        Site, SupplierAddress, CustomerAddress,
    )

    if scenario_id not in _SCENARIO_IDS:
        scenario_id = "overview"

    title = next(s["title"] for s in SCENARIOS if s["id"] == scenario_id)

    # -- Load lookup tables ----------------------------------------------------
    sites          = {s.name: s for s in db.query(Site).all()}
    supplier_addrs = {s.name: s for s in db.query(SupplierAddress).all()}
    customer_addrs = {c.name: c for c in db.query(CustomerAddress).all()}

    # Primary site per SKU (first inventory record wins)
    sku_to_site: dict[str, str] = {}
    for inv in db.query(Inventory).all():
        if inv.sku not in sku_to_site:
            sku_to_site[inv.sku] = inv.location

    connections: list[dict] = []

    # -- Inbound connections (PurchaseOrder -> Site) ----------------------------
    want_inbound = scenario_id in ("overview", "inbound", "atRisk")
    if want_inbound and flow_type != "outbound":
        groups: dict[tuple, list] = defaultdict(list)
        for po in db.query(PurchaseOrder).all():
            site_name = sku_to_site.get(po.material)
            if not site_name:
                continue
            if po.supplier not in supplier_addrs or site_name not in sites:
                continue
            if scenario_id == "atRisk" and po.status != "Delayed" and po.risk_level != "High":
                continue
            groups[(po.supplier, site_name)].append(po)

        for idx, ((sup_name, site_name), pos) in enumerate(groups.items()):
            s_addr  = supplier_addrs[sup_name]
            site    = sites[site_name]
            delayed = sum(1 for p in pos if p.status == "Delayed" or p.risk_level == "High")
            weight  = min(10, max(1, len(pos)))
            label   = (
                f"{len(pos)} POs · {delayed} delayed"
                if delayed else
                f"{len(pos)} active POs"
            )
            connections.append({
                "id":     f"li{idx:03d}",
                "type":   "inbound",
                "mode":   _mode(s_addr.country),
                "src":    {"name": s_addr.name, "lat": s_addr.latitude,  "lng": s_addr.longitude,  "role": "supplier"},
                "tgt":    {"name": site_name,   "lat": site.latitude,    "lng": site.longitude,    "role": "warehouse"},
                "weight": weight,
                "label":  label,
                "info":   f"{len(pos)} purchase orders from {sup_name} to {site_name}. {delayed} at risk.",
            })

    # -- Outbound connections (Site -> Customer) --------------------------------
    want_outbound = scenario_id in ("overview", "outbound", "atRisk")
    if want_outbound and flow_type != "inbound":
        groups2: dict[tuple, list] = defaultdict(list)
        for order in db.query(OutboundOrder).all():
            site_name = sku_to_site.get(order.material)
            if not site_name:
                continue
            if order.customer not in customer_addrs or site_name not in sites:
                continue
            if scenario_id == "atRisk" and order.dispatch_risk != "High":
                continue
            groups2[(site_name, order.customer)].append(order)

        for idx, ((site_name, cust_name), orders) in enumerate(groups2.items()):
            site   = sites[site_name]
            c_addr = customer_addrs[cust_name]
            high   = sum(1 for o in orders if o.dispatch_risk == "High")
            weight = min(10, max(1, len(orders)))
            label  = (
                f"{len(orders)} orders · {high} high-risk"
                if high else
                f"{len(orders)} active orders"
            )
            connections.append({
                "id":     f"lo{idx:03d}",
                "type":   "outbound",
                "mode":   "road",
                "src":    {"name": site_name,  "lat": site.latitude,   "lng": site.longitude,   "role": "warehouse"},
                "tgt":    {"name": cust_name,  "lat": c_addr.latitude, "lng": c_addr.longitude, "role": "customer"},
                "weight": weight,
                "label":  label,
                "info":   f"{len(orders)} outbound orders to {cust_name} from {site_name}. {high} high-risk.",
            })

    # -- Apply extra filters ---------------------------------------------------
    if flow_type:
        connections = [c for c in connections if c["type"] == flow_type]

    if node_role:
        connections = [
            c for c in connections
            if c["src"]["role"] == node_role or c["tgt"]["role"] == node_role
        ]

    if node:
        nl = node.lower()
        connections = [
            c for c in connections
            if nl in c["src"]["name"].lower() or nl in c["tgt"]["name"].lower()
        ]

    return {
        "scenarioId":  scenario_id,
        "title":       title,
        "connections": connections,
    }
