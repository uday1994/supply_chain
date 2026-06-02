// ─── Domain types (mirror the page's local types) ─────────────────────────────

export type TransportMode = "air" | "rail" | "road" | "ocean";
export type FlowType = "inbound" | "outbound";
export type NodeRole = "supplier" | "factory" | "warehouse" | "retail";

export interface FlowNode {
  name: string;
  lat: number;
  lng: number;
  role: NodeRole;
}

export interface FlowConnection {
  id: string;
  type: FlowType;
  mode: TransportMode;
  src: FlowNode;
  tgt: FlowNode;
  /** Line thickness weight (1–10 scale) */
  weight: number;
  /** Human-readable throughput label, e.g. "4.2M chips/wk · Transit 1.5d" */
  label: string;
  /** Optional detail shown in tooltips / info panels */
  info?: string;
}

// ─── GET /supply-tracker/scenarios ───────────────────────────────────────────
//
// Returns the list of named supply-chain scenario presets available to load
// into the map.
//
// Example request:
//   GET /api/v1/supply-tracker/scenarios
//
// Example response:
//   {
//     "scenarios": [
//       { "id": "electronicsChain",  "title": "High-Tech Consumer Electronics (Global)" },
//       { "id": "automotiveGrid",    "title": "Automotive Just-in-Time Matrix (North America)" },
//       { "id": "pharmaColdChain",   "title": "Pharma Biotech Thermal Distribution" },
//       { "id": "empty",             "title": "Clear Canvas" }
//     ]
//   }

export interface ScenarioSummary {
  /** Stable identifier used as the key in subsequent requests */
  id: string;
  /** Display name shown in the scenario selector */
  title: string;
}

export interface ScenariosResponse {
  scenarios: ScenarioSummary[];
}

// ─── GET /supply-tracker/connections ─────────────────────────────────────────
//
// Returns the full set of flow connections (and their embedded node data) for a
// given scenario. Each connection carries both the source and target FlowNode
// inline so a single request is enough to render the map and sidebar.
//
// Query params:
//   scenarioId  – which preset to load (default: "electronicsChain")
//   type        – filter to "inbound" or "outbound" only (optional)
//   nodeRole    – filter by node role on either end (optional)
//   node        – only return connections that involve this node name (optional)
//
// Example request:
//   GET /api/v1/supply-tracker/connections?scenarioId=electronicsChain
//
// Example response:
//   {
//     "scenarioId": "electronicsChain",
//     "title": "High-Tech Consumer Electronics (Global)",
//     "connections": [
//       {
//         "id": "e1",
//         "type": "inbound",
//         "mode": "air",
//         "src": { "name": "Hsinchu Fabricators (TSMC)", "lat": 24.7821, "lng": 120.9928, "role": "supplier" },
//         "tgt": { "name": "Shenzhen Assembly Complex",  "lat": 22.5431, "lng": 114.0579, "role": "factory"  },
//         "weight": 5,
//         "label": "4.2M chips/wk · Transit 1.5d",
//         "info": "Highly vulnerable high-tech component transport."
//       },
//       {
//         "id": "e2",
//         "type": "inbound",
//         "mode": "air",
//         "src": { "name": "Seoul DRAM Depots",         "lat": 37.5665, "lng": 126.978,  "role": "supplier" },
//         "tgt": { "name": "Shenzhen Assembly Complex", "lat": 22.5431, "lng": 114.0579, "role": "factory"  },
//         "weight": 4,
//         "label": "2.8M modules/wk · Transit 1d",
//         "info": "Express component routing for final assembly."
//       },
//       {
//         "id": "e3",
//         "type": "outbound",
//         "mode": "ocean",
//         "src": { "name": "Shenzhen Assembly Complex", "lat": 22.5431, "lng": 114.0579, "role": "factory"   },
//         "tgt": { "name": "Rotterdam Euro-Gateway",    "lat": 51.9244, "lng": 4.4777,   "role": "warehouse" },
//         "weight": 8,
//         "label": "25k Units/Day · Transit 22d",
//         "info": "Primary EU outbound oceanic shipping lane."
//       }
//     ]
//   }

export interface ConnectionsParams {
  /** Scenario to load (default: "electronicsChain") */
  scenarioId?: string;
  /** Restrict to one flow direction */
  type?: FlowType;
  /** Only return connections where src or tgt has this role */
  nodeRole?: NodeRole;
  /** Only return connections that involve this exact node name */
  node?: string;
}

export interface ConnectionsResponse {
  scenarioId: string;
  title: string;
  connections: FlowConnection[];
}
