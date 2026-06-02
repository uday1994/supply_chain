import { type DateRangeParams } from "../dashboard/dashboard.types";

export type { DateRangeParams };

export type TrackStatus =
  | "Delayed"
  | "Ready for Pickup"
  | "In Transit"
  | "On Schedule";
export type RiskLevel = "HIGH" | "MEDIUM" | "LOW";
export type AgentPriority = "HIGH" | "MEDIUM" | "LOW";

// ─── GET /supply-agent/overview ───────────────────────────────────────────────
//
// Returns all data for the Agent Console tab: stat cards, critical alert,
// numbered recommended actions, and the "Needs Immediate Attention" item list.
//
// Example request:
//   GET /api/v1/supply-agent/overview?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "lastRunAt": "2026-05-19T00:03:15Z",
//     "confidencePct": 94,
//     "stats": {
//       "delayedPOs": 5,
//       "atRiskOutbound": 3,
//       "criticalSuppliers": 5,
//       "immediateActions": 8
//     },
//     "criticalAlert": {
//       "overdueSuppliers": ["NVIDIA Enterprise", "Mellanox / NVIDIA", "AMD Global Supply", "SK Hynix Korea", "Micron Technology"],
//       "criticalSkuCount": 8,
//       "atRiskOutboundCount": 3
//     },
//     "recommendedActions": [
//       { "id": 1, "text": "Escalate immediately with NVIDIA Enterprise, Mellanox / NVIDIA, AMD Global Supply, SK Hynix Korea, Micron Technology for expedited shipping." },
//       { "id": 2, "text": "Trigger emergency reorder for 8 critical SKUs." },
//       { "id": 3, "text": "Review 3 high-risk outbound orders — consider partial fulfillment." }
//     ],
//     "attentionItems": [
//       {
//         "po": "PO-20124", "supplier": "Mellanox / NVIDIA", "sku": "IB-HDR200",
//         "eta": "2026-05-12", "blocksOrder": "ORD-4030", "blocksLabel": "Cognizant Pune Delivery",
//         "suggestion": "Expedite or source from alternative supplier.", "priority": "HIGH"
//       }
//     ]
//   }

export interface AgentAttentionItem {
  po: string;
  supplier: string;
  sku: string;
  /** ISO date string, e.g. "2026-05-12" */
  eta: string;
  blocksOrder: string;
  blocksLabel: string;
  suggestion: string;
  priority: AgentPriority;
}

export interface AgentRecommendedAction {
  id: number;
  /** Plain-text recommendation sentence */
  text: string;
}

export interface AgentOverviewResponse {
  /** ISO datetime of the last agent analysis run */
  lastRunAt: string;
  /** LLM confidence score (0–100) */
  confidencePct: number;
  stats: {
    delayedPOs: number;
    atRiskOutbound: number;
    criticalSuppliers: number;
    immediateActions: number;
  };
  criticalAlert: {
    overdueSuppliers: string[];
    criticalSkuCount: number;
    atRiskOutboundCount: number;
  };
  recommendedActions: AgentRecommendedAction[];
  attentionItems: AgentAttentionItem[];
}

// ─── GET /supply-agent/inbound ────────────────────────────────────────────────
//
// Returns a paginated list of inbound purchase orders for the Inbound Orders tab.
//
// Query params:
//   from, to    – date range
//   status      – filter to a single TrackStatus (optional)
//   risk        – filter to a single RiskLevel (optional)
//
// Example request:
//   GET /api/v1/supply-agent/inbound?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "total": 8,
//     "items": [
//       {
//         "po": "PO-20124", "supplier": "Mellanox / NVIDIA", "material": "IB-HDR200",
//         "status": "Delayed", "risk": "HIGH", "supplierScore": 20,
//         "arrivalDate": "2026-05-10", "overdueLabel": "8d overdue"
//       },
//       {
//         "po": "PO-20129", "supplier": "Intel Fab Network", "material": "XE9-NIC-2P",
//         "status": "In Transit", "risk": "MEDIUM", "supplierScore": 55,
//         "arrivalDate": "2026-05-21", "overdueLabel": null
//       }
//     ]
//   }

export interface InboundOrderRow {
  po: string;
  supplier: string;
  material: string;
  status: TrackStatus;
  risk: RiskLevel;
  /** Supplier reliability score (0–100) */
  supplierScore: number;
  /** ISO date string, e.g. "2026-05-10" */
  arrivalDate: string;
  /** Human-readable overdue label (e.g. "8d overdue") or null if on schedule */
  overdueLabel: string | null;
}

export interface InboundOrdersParams extends DateRangeParams {
  status?: TrackStatus;
  risk?: RiskLevel;
}

export interface InboundOrdersResponse {
  total: number;
  items: InboundOrderRow[];
}

// ─── GET /supply-agent/outbound ───────────────────────────────────────────────
//
// Returns a paginated list of outbound orders for the Outbound Orders tab.
//
// Query params:
//   from, to    – date range
//   status      – filter to a single TrackStatus (optional)
//   risk        – filter to a single RiskLevel (optional)
//
// Example request:
//   GET /api/v1/supply-agent/outbound?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "total": 8,
//     "items": [
//       {
//         "ord": "ORD-4027", "customer": "HCL Technologies Noida", "material": "SSD-3840G",
//         "status": "Delayed", "dispatchRisk": "HIGH", "fulfillmentScore": 18,
//         "shipDate": "2026-05-06", "overdueLabel": "12d overdue"
//       },
//       {
//         "ord": "ORD-4034", "customer": "Wipro Hyderabad DC", "material": "DL380-GEN11",
//         "status": "On Schedule", "dispatchRisk": "LOW", "fulfillmentScore": 85,
//         "shipDate": "2026-05-25", "overdueLabel": null
//       }
//     ]
//   }

export interface OutboundOrderRow {
  ord: string;
  customer: string;
  material: string;
  status: TrackStatus;
  dispatchRisk: RiskLevel;
  /** Fulfilment score (0–100) */
  fulfillmentScore: number;
  /** ISO date string, e.g. "2026-05-06" */
  shipDate: string;
  /** Human-readable overdue label or null if on schedule */
  overdueLabel: string | null;
}

export interface OutboundOrdersParams extends DateRangeParams {
  status?: TrackStatus;
  risk?: RiskLevel;
}

export interface OutboundOrdersResponse {
  total: number;
  items: OutboundOrderRow[];
}
