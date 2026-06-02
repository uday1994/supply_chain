import { type DateRangeParams } from "../dashboard/dashboard.types";

export type { DateRangeParams };

export type SkuStatus = "CRITICAL" | "LOW STOCK" | "HEALTHY" | "EXCESS";

// ─── GET /inventory/summary ───────────────────────────────────────────────────
//
// Returns the four status-card counts shown at the top of the page.
//
// Example request:
//   GET /api/v1/inventory/summary?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "totalSkus": 51,
//     "statusCounts": {
//       "CRITICAL":  { "count": 8,  "total": 51 },
//       "LOW STOCK": { "count": 13, "total": 51 },
//       "HEALTHY":   { "count": 13, "total": 51 },
//       "EXCESS":    { "count": 17, "total": 51 }
//     }
//   }

export interface InventorySummaryResponse {
  totalSkus: number;
  statusCounts: Record<SkuStatus, { count: number; total: number }>;
}

// ─── GET /inventory/skus ──────────────────────────────────────────────────────
//
// Returns a paginated, searchable list of SKU rows for the inventory table.
//
// Query params:
//   from, to      – date range (ISO dates)
//   search        – free-text filter across sku, product, and location fields
//   status        – filter to a single SkuStatus value (optional)
//
// Example request:
//   GET /api/v1/inventory/skus?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "total": 10,
//     "items": [
//       {
//         "sku": "CPU-H100-96G",
//         "product": "H100 96GB GPU Module",
//         "location": "Chennai",
//         "stockQty": 3,
//         "dailyDemand": "4/day",
//         "daysOfSupply": 0.8,
//         "status": "CRITICAL"
//       },
//       {
//         "sku": "CPU-EPYC-9654",
//         "product": "AMD EPYC 9654 Processor",
//         "location": "Bangalore",
//         "stockQty": 10,
//         "dailyDemand": "5/day",
//         "daysOfSupply": 2,
//         "status": "CRITICAL"
//       }
//     ]
//   }

export interface SkuRow {
  sku: string;
  product: string;
  location: string;
  stockQty: number;
  /** Human-readable demand rate, e.g. "4/day" */
  dailyDemand: string;
  daysOfSupply: number;
  status: SkuStatus;
}

export interface SkusParams extends DateRangeParams {
  search?: string;
  status?: SkuStatus;
}

export interface SkusResponse {
  total: number;
  items: SkuRow[];
}

// ─── GET /inventory/ai-analysis ──────────────────────────────────────────────
//
// Returns the AI Analysis panel content: root cause narrative, confidence
// score, and the list of recommended remediation actions.
//
// Example request:
//   GET /api/v1/inventory/ai-analysis?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "confidencePct": 94,
//     "rootCause": "Supplier-side delays from NVIDIA Enterprise and Mellanox / NVIDIA are starving critical SKUs at Chennai, Bangalore, Mumbai, Delhi, Kolkata, Noida, Ahmedabad...",
//     "affectedSuppliers": ["NVIDIA Enterprise", "Mellanox / NVIDIA"],
//     "affectedLocations": ["Chennai", "Bangalore", "Mumbai", "Delhi", "Kolkata", "Noida", "Ahmedabad"],
//     "blockedCustomers":  ["Infosys Mysuru Campus", "HCL Technologies Noida"],
//     "resolvableToday": 8,
//     "recommendedActions": [
//       { "sku": "GPU-H100-96G",   "priority": "HIGH", "label": "Transfer GPU-H100-96G to Chennai",   "subtitle": "Stockout in 0 days" },
//       { "sku": "CPU-EPYC-9654",  "priority": "HIGH", "label": "Transfer CPU-EPYC-9654 to Bangalore", "subtitle": "Stockout in 2 days" },
//       { "sku": "SRV-DL380",      "priority": "HIGH", "label": "Transfer SRV-DL380 to Mumbai",        "subtitle": "Stockout in 2 days" }
//     ]
//   }

export type ActionPriority = "HIGH" | "MEDIUM" | "LOW";

export interface RecommendedAction {
  sku: string;
  priority: ActionPriority;
  /** Short imperative label, e.g. "Transfer GPU-H100-96G to Chennai" */
  label: string;
  /** Urgency subtitle shown below the label, e.g. "Stockout in 0 days" */
  subtitle: string;
}

export interface AiAnalysisResponse {
  /** Model confidence as a percentage (0–100) */
  confidencePct: number;
  /** Full root cause narrative (may contain markdown) */
  rootCause: string;
  /** Supplier names highlighted in the narrative */
  affectedSuppliers: string[];
  /** Location names highlighted in the narrative */
  affectedLocations: string[];
  /** Customer names whose outbound fulfilment is blocked */
  blockedCustomers: string[];
  /** Number of critical cases resolvable today via internal reallocation */
  resolvableToday: number;
  recommendedActions: RecommendedAction[];
}

// ─── GET /inventory/heatmap ───────────────────────────────────────────────────
//
// Returns location-level inventory health status used to render the
// "Inventory Health Heatmap" card and the Location × Category matrix.
//
// Example request:
//   GET /api/v1/inventory/heatmap?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "locations": [
//       { "name": "Chennai",   "status": "CRITICAL"  },
//       { "name": "Mumbai",    "status": "CRITICAL"  },
//       { "name": "Bangalore", "status": "CRITICAL"  },
//       { "name": "Delhi",     "status": "CRITICAL"  },
//       { "name": "Kolkata",   "status": "LOW STOCK" },
//       { "name": "Pune",      "status": "LOW STOCK" },
//       { "name": "Ahmedabad", "status": "LOW STOCK" },
//       { "name": "Hyderabad", "status": "HEALTHY"   },
//       { "name": "Noida",     "status": "HEALTHY"   },
//       { "name": "Jaipur",    "status": "EXCESS"    },
//       { "name": "Lucknow",   "status": "EXCESS"    }
//     ],
//     "categories": ["GPU", "CPU", "Server", "Storage", "Memory", "Networking"],
//     "matrix": [
//       { "location": "Chennai",   "values": ["CRITICAL", "CRITICAL", "LOW STOCK", "HEALTHY",  "LOW STOCK", "HEALTHY"] },
//       { "location": "Mumbai",    "values": ["CRITICAL", "LOW STOCK","CRITICAL",  "LOW STOCK", "HEALTHY",  "EXCESS"  ] },
//       { "location": "Bangalore", "values": ["LOW STOCK","CRITICAL", "HEALTHY",   "CRITICAL",  "EXCESS",   "HEALTHY" ] },
//       { "location": "Delhi",     "values": ["CRITICAL", "HEALTHY",  "LOW STOCK", "CRITICAL",  "LOW STOCK","LOW STOCK"] },
//       { "location": "Kolkata",   "values": ["LOW STOCK","LOW STOCK","HEALTHY",   "HEALTHY",   "CRITICAL", "EXCESS"  ] },
//       { "location": "Pune",      "values": ["HEALTHY",  "LOW STOCK","EXCESS",    "LOW STOCK", "HEALTHY",  "CRITICAL"] },
//       { "location": "Hyderabad", "values": ["HEALTHY",  "HEALTHY",  "EXCESS",    "EXCESS",    "HEALTHY",  "HEALTHY" ] },
//       { "location": "Noida",     "values": ["EXCESS",   "HEALTHY",  "HEALTHY",   "EXCESS",    "EXCESS",   "LOW STOCK"] }
//     ]
//   }

export interface LocationHealth {
  name: string;
  /** Worst-case status across all categories for this location */
  status: SkuStatus;
}

export interface HeatmapMatrixRow {
  location: string;
  /** Status per category column, in the same order as `categories` */
  values: SkuStatus[];
}

export interface HeatmapResponse {
  locations: LocationHealth[];
  /** Ordered list of category column headers */
  categories: string[];
  /** Full location × category status matrix */
  matrix: HeatmapMatrixRow[];
}
