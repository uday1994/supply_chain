// ─── Shared ───────────────────────────────────────────────────────────────────

/** Query params accepted by every dashboard endpoint (mirrors DateRangeFilter). */
export interface DateRangeParams {
  /** ISO date, e.g. "2026-04-20" */
  from?: string;
  /** ISO date, e.g. "2026-05-19" */
  to?: string;
}

// ─── GET /dashboard/summary ──────────────────────────────────────────────────
//
// Returns the four top-level KPI stat cards shown above the tab bar.
//
// Example request:
//   GET /api/v1/dashboard/summary?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "criticalShortages": { "count": 8,  "total": 51 },
//     "inboundDelays":     { "count": 5,  "total": 37 },
//     "outboundAtRisk":    { "count": 3,  "total": 37 },
//     "openActions":       { "count": 55, "overdue": 16 }
//   }

export interface DashboardSummaryResponse {
  /** Number of SKUs in critical shortage and the overall active SKU count. */
  criticalShortages: { count: number; total: number };
  /** Inbound POs currently delayed and the total inbound PO count. */
  inboundDelays: { count: number; total: number };
  /** Outbound orders at risk and the total outbound order count. */
  outboundAtRisk: { count: number; total: number };
  /** Total open action items and how many are overdue. */
  openActions: { count: number; overdue: number };
}

// ─── GET /dashboard/inventory-insights ───────────────────────────────────────
//
// Drives the "Inventory Insights" tab: insight cards, pie chart,
// demand area chart, region map pins, and the quarterly forecast table.
//
// Example request:
//   GET /api/v1/dashboard/inventory-insights?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "totalActiveSkus": 51,
//     "topPerformanceRegion": "Pune Corridor",
//     "highestSellingProduct": "100G Transceiver",
//     "bufferIndexLabel": "Optimal (1.2x)",
//     "bufferIndexHealthy": true,
//     "categoryDistribution": [
//       { "name": "Processors",     "skus": 8,  "pct": 16, "color": "#1e88e5" },
//       { "name": "Memory Modules", "skus": 5,  "pct": 10, "color": "#43a047" },
//       { "name": "Storage Ctrl",   "skus": 8,  "pct": 16, "color": "#fb8c00" },
//       { "name": "Transceivers",   "skus": 9,  "pct": 18, "color": "#e53935" },
//       { "name": "Other",          "skus": 21, "pct": 41, "color": "#78909c" }
//     ],
//     "quarterlyDemand": [
//       { "label": "Q1 (SETUP)",       "demand": 20 },
//       { "label": "Q2 (EXPANSION)",   "demand": 90 },
//       { "label": "Q3 (MAINTENANCE)", "demand": 55 },
//       { "label": "Q4 (RUNOUT)",      "demand": 72 }
//     ],
//     "regionPins": [
//       { "label": "Mumbai",    "x": 35, "y": 55, "color": "#fb8c00", "count": 2 },
//       { "label": "Pune",      "x": 38, "y": 62, "color": "#f57c00", "count": 3 },
//       { "label": "Delhi",     "x": 55, "y": 22, "color": "#e53935", "count": 4 },
//       { "label": "Bangalore", "x": 42, "y": 78, "color": "#1e88e5", "count": 1 },
//       { "label": "Hyderabad", "x": 50, "y": 65, "color": "#43a047", "count": 1 }
//     ],
//     "quarterlyForecast": [
//       { "category": "Processors",     "q1": "Stable",   "q2": "Peak Supply Span",  "q3": "Moderate Delay", "q4": "Stable"  },
//       { "category": "Memory Modules", "q1": "Tight",    "q2": "High Demand",       "q3": "Restocked",      "q4": "Optimal" },
//       { "category": "Transceivers",   "q1": "At Risk",  "q2": "Severe Shortage",   "q3": "Recovering",     "q4": "Stable"  }
//     ]
//   }

export interface CategoryItem {
  /** Display name, e.g. "Processors" */
  name: string;
  /** Number of SKUs in this category */
  skus: number;
  /** Percentage share of total SKUs (0–100) */
  pct: number;
  /** Hex colour for the pie slice and legend dot */
  color: string;
}

export interface DemandPoint {
  /** Quarter label shown on the X-axis, e.g. "Q2 (EXPANSION)" */
  label: string;
  /** Demand index value (arbitrary unit, 0–100 scale used in charts) */
  demand: number;
}

export interface RegionPin {
  /** City / region name displayed in the tooltip */
  label: string;
  /** Latitude for map positioning */
  lat: number;
  /** Longitude for map positioning */
  lng: number;
  /** Hex colour for the pin circle and pulse ring */
  color: string;
  /** Number of critical shortages associated with this region */
  count: number;
}

export interface QuarterlyRow {
  /** Product category name */
  category: string;
  /** Supply / demand status label for Q1 */
  q1: string;
  /** Supply / demand status label for Q2 */
  q2: string;
  /** Supply / demand status label for Q3 */
  q3: string;
  /** Supply / demand status label for Q4 */
  q4: string;
}

export interface InventoryInsightsResponse {
  totalActiveSkus: number;
  topPerformanceRegion: string;
  highestSellingProduct: string;
  /** Human-readable buffer index, e.g. "Optimal (1.2x)" */
  bufferIndexLabel: string;
  /** true = green/healthy colour, false = warning colour */
  bufferIndexHealthy: boolean;
  categoryDistribution: CategoryItem[];
  quarterlyDemand: DemandPoint[];
  regionPins: RegionPin[];
  quarterlyForecast: QuarterlyRow[];
}

// ─── GET /dashboard/inbound ───────────────────────────────────────────────────
//
// Drives the "Inbound Logistics" tab: insight cards, supplier reliability
// bars, and the PO pipeline status breakdown.
//
// Example request:
//   GET /api/v1/dashboard/inbound?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "totalSuppliers": 17,
//     "activeInboundPOs": 37,
//     "onTimePerformancePct": 86.5,
//     "mostFrequentSupplier": "Celestica India",
//     "suppliers": [
//       { "name": "Celestica India",     "orders": 5, "onTimePct": 100 },
//       { "name": "SK Hynix Korea",      "orders": 4, "onTimePct": 75  },
//       { "name": "NVIDIA Enterprise",   "orders": 3, "onTimePct": 67  },
//       { "name": "Micron Technology",   "orders": 3, "onTimePct": 67  },
//       { "name": "Cisco Systems India", "orders": 3, "onTimePct": 100 }
//     ],
//     "poPipeline": [
//       { "label": "Delivered",     "count": 23, "pct": 62, "color": "#43a047" },
//       { "label": "Delayed",       "count": 5,  "pct": 14, "color": "#e53935" },
//       { "label": "Ordered",       "count": 3,  "pct": 8,  "color": "#1e88e5" },
//       { "label": "In Transit",    "count": 2,  "pct": 5,  "color": "#29b6f6" },
//       { "label": "Shipped",       "count": 2,  "pct": 5,  "color": "#7e57c2" },
//       { "label": "Arriving Soon", "count": 1,  "pct": 3,  "color": "#ffa726" },
//       { "label": "Pending",       "count": 1,  "pct": 3,  "color": "#90a4ae" }
//     ]
//   }

export interface SupplierItem {
  name: string;
  /** Total POs placed with this supplier in the date range */
  orders: number;
  /** On-time delivery percentage (0–100) */
  onTimePct: number;
}

export interface POStatusItem {
  /** Status label, e.g. "Delivered", "Delayed" */
  label: string;
  count: number;
  /** Percentage of total POs (0–100) */
  pct: number;
  /** Hex colour for the status badge */
  color: string;
}

export interface InboundOverviewResponse {
  totalSuppliers: number;
  activeInboundPOs: number;
  /** Overall on-time delivery rate across all suppliers (0–100) */
  onTimePerformancePct: number;
  mostFrequentSupplier: string;
  suppliers: SupplierItem[];
  poPipeline: POStatusItem[];
}

// ─── GET /dashboard/outbound ─────────────────────────────────────────────────
//
// Drives the "Outbound Operations" tab: insight cards, enterprise customer
// list with risk scores, and the weekly shipment volume bar chart.
//
// Example request:
//   GET /api/v1/dashboard/outbound?from=2026-04-20&to=2026-05-19
//
// Example response:
//   {
//     "activeCustomers": 11,
//     "outboundDispatches": 37,
//     "uniqueSkusDemanded": 26,
//     "atRiskBacklogs": 3,
//     "customers": [
//       { "name": "SBI Capital Markets",     "orders": 4, "riskLabel": "Healthy",   "riskColor": "#2e7d32", "riskBg": "#e8f5e9", "color": "#43a047", "progress": 100 },
//       { "name": "TCS Global Data Hub",     "orders": 4, "riskLabel": "Healthy",   "riskColor": "#2e7d32", "riskBg": "#e8f5e9", "color": "#43a047", "progress": 95  },
//       { "name": "Reliance Jio DataCenter", "orders": 4, "riskLabel": "Healthy",   "riskColor": "#2e7d32", "riskBg": "#e8f5e9", "color": "#43a047", "progress": 90  },
//       { "name": "ISRO Satellite Centre",   "orders": 4, "riskLabel": "Healthy",   "riskColor": "#2e7d32", "riskBg": "#e8f5e9", "color": "#43a047", "progress": 88  },
//       { "name": "Wipro Chennai SEZ",       "orders": 3, "riskLabel": "1 At-Risk", "riskColor": "#e65100", "riskBg": "#fff3e0", "color": "#fb8c00", "progress": 60  }
//     ],
//     "weeklyShipments": [
//       { "week": "Week 1", "units": 2100, "color": "#b0bec5" },
//       { "week": "Week 2", "units": 1850, "color": "#80cbc4" },
//       { "week": "Week 3", "units": 3240, "color": "#e53935" },
//       { "week": "Week 4", "units": 1730, "color": "#b0bec5" }
//     ]
//   }

export interface CustomerItem {
  name: string;
  /** Number of active outbound orders for this customer */
  orders: number;
  /** Risk label, e.g. "Healthy", "1 At-Risk" */
  riskLabel: string;
  /** Hex colour for the risk badge text */
  riskColor: string;
  /** Hex colour for the risk badge background */
  riskBg: string;
  /** Hex colour for the progress bar fill */
  color: string;
  /** Fulfilment progress percentage (0–100) */
  progress: number;
}

export interface WeeklyShipment {
  /** Label for the bar, e.g. "Week 1" */
  week: string;
  units: number;
  /** Hex colour for this week's bar */
  color: string;
}

export interface DispatchStatusItem {
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface OutboundOverviewResponse {
  activeCustomers: number;
  outboundDispatches: number;
  uniqueSkusDemanded: number;
  atRiskBacklogs: number;
  customers: CustomerItem[];
  weeklyShipments: WeeklyShipment[];
  dispatchStatusBreakdown: DispatchStatusItem[];
}
