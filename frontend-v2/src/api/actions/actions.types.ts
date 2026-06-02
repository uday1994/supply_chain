import { type DateRangeParams } from "../dashboard/dashboard.types";

export type { DateRangeParams };

export type ActionCategory = "Inventory" | "Inbound" | "Outbound";
export type ActionPriority = "High" | "Medium" | "Low";

// ─── GET /actions ─────────────────────────────────────────────────────────────
//
// Returns a filterable list of action items plus summary counters
// for the header chips and category filter buttons.
//
// Query params:
//   from, to     – date range
//   category     – filter to "Inventory" | "Inbound" | "Outbound" (optional)
//   priority     – filter to "High" | "Medium" | "Low" (optional)
//   overdue      – filter to overdue-only items when true (optional)
//
// Example request:
//   GET /api/v1/actions?from=2026-04-20&to=2026-05-19&category=Inventory
//
// Example response:
//   {
//     "summary": {
//       "overdueCount": 8,
//       "highPriorityCount": 8,
//       "totalCount": 55,
//       "categoryCounts": { "Inventory": 38, "Inbound": 10, "Outbound": 7 }
//     },
//     "items": [
//       {
//         "id": "i01", "priority": "High", "sku": "GPU-H100-96G", "location": "Chennai",
//         "issueText": "Stockout ", "issueRed": "in 0 days",
//         "whatToDo": "Transfer stock", "category": "Inventory", "overdue": true
//       },
//       {
//         "id": "i02", "priority": "High", "sku": "CPU-EPYC-9654", "location": "Bangalore",
//         "issueText": "Stockout ", "issueRed": "in 2 days",
//         "whatToDo": "Transfer stock", "category": "Inventory", "overdue": true
//       },
//       {
//         "id": "b01", "priority": "High", "sku": "IB-HDR200", "location": "Rotterdam → Chennai",
//         "issueText": "Delayed ", "issueRed": "8d overdue",
//         "whatToDo": "Expedite", "category": "Inbound", "overdue": true
//       },
//       {
//         "id": "c01", "priority": "High", "sku": "SSD-3840G", "location": "HCL Technologies Noida",
//         "issueText": "Dispatch delayed ", "issueRed": "12d late",
//         "whatToDo": "Expedite", "category": "Outbound", "overdue": true
//       }
//     ]
//   }

export interface ActionItem {
  id: string;
  priority: ActionPriority;
  sku: string;
  /** Location, route, or customer name depending on category */
  location: string;
  /** Plain prefix of the issue description */
  issueText: string;
  /** Red-highlighted suffix of the issue description, e.g. "in 0 days" */
  issueRed: string;
  /** Recommended remediation label, e.g. "Transfer stock", "Expedite" */
  whatToDo: string;
  category: ActionCategory;
  overdue: boolean;
  // Enriched fields returned by the API for AI validate
  product_name?: string;
  impact?: string;
  // Inbound-specific
  po_number?: string;
  supplier?: string;
  material?: string;
  // Outbound-specific
  order_number?: string;
  customer?: string;
}

export interface ActionsSummary {
  overdueCount: number;
  highPriorityCount: number;
  totalCount: number;
  /** Item count per category — used by the category filter button badges */
  categoryCounts: Record<ActionCategory, number>;
}

export interface ActionsParams extends DateRangeParams {
  category?: ActionCategory;
  priority?: ActionPriority;
  /** When true, return only overdue items */
  overdue?: boolean;
}

export interface ActionsResponse {
  /** Aggregated counters — always reflects the full unfiltered dataset */
  summary: ActionsSummary;
  items: ActionItem[];
}
