from fastapi import APIRouter, Query, Depends
from typing import Optional
from services.supply_tracker_service import get_scenarios, get_connections
from database import get_db

router = APIRouter(prefix="/api/v1/supply-tracker", tags=["supply-tracker"])


@router.get("/scenarios")
def list_scenarios():
    return get_scenarios()


@router.get("/connections")
def list_connections(
    scenarioId: Optional[str] = Query("overview"),
    type: Optional[str] = Query(None),
    nodeRole: Optional[str] = Query(None),
    node: Optional[str] = Query(None),
    db=Depends(get_db),
):
    return get_connections(
        db=db,
        scenario_id=scenarioId if isinstance(scenarioId, str) else "overview",
        flow_type=type     if isinstance(type,     str) else None,
        node_role=nodeRole if isinstance(nodeRole, str) else None,
        node=node          if isinstance(node,     str) else None,
    )
