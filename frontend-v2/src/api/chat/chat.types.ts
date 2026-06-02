export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

/* ---- Payloads ---- */

export interface SendMessagePayload {
  message: string;
  conversationId?: string;
}

export interface ChatResponse {
  id: string;
  message: string;
  conversationId: string;
}

/* ---- History ---- */

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: number;
  createdAt: number;
}

export interface ChatHistoryResponse {
  conversations: ConversationSummary[];
  total: number;
}

export interface ChatHistoryParams {
  page?: number;
  limit?: number;
}

/* ---- Search ---- */

export interface SearchChatsParams {
  query: string;
  limit?: number;
}

export interface SearchResultSnippet {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface SearchResult {
  conversation: ConversationSummary;
  snippets: SearchResultSnippet[];
}

export interface SearchChatsResponse {
  results: SearchResult[];
  total: number;
}

export interface Suggestion {
  icon: string;
  text: string;
  category: string;
}

export interface SuggestionsResponse {
  suggestions: Suggestion[];
}

export interface AnalyzeTopAction {
  priority: "High" | "Medium" | "Low";
  action: string;
  source: "inventory" | "inbound" | "outbound";
}

export interface AnalyzeResponse {
  insight: string;
  confidence: number;
  top_actions: AnalyzeTopAction[];
  summary: {
    at_risk_skus: number;
    critical_shortages: number;
    inbound_delays: number;
    open_actions: number;
    resolvable_by_transfer: number;
  };
}

export interface RootCauseAffectedSku {
  sku: string;
  days_of_supply: number;
  risk_level: "critical" | "low_stock" | "healthy";
}

export interface RootCauseDelay {
  po_number: string;
  supplier: string;
  material: string;
  status: string;
  eta: string;
  risk_level: "High" | "Medium" | "Low";
}

export interface RootCauseResponse {
  location: string;
  status: string;
  headline: string;
  root_cause: string;
  affected_skus: RootCauseAffectedSku[];
  contributing_delays: RootCauseDelay[];
  recommendation: string;
  source: string;
}

export interface SupplyDelayAffectedOutbound {
  order_number: string;
  customer: string;
}

export interface SupplyDelayPO {
  po_number: string;
  supplier: string;
  material: string;
  status: string;
  eta: string;
  original_eta: string;
  risk_level: "High" | "Medium" | "Low";
  order_date: string;
  inbound_cost: number;
  affected_outbound: SupplyDelayAffectedOutbound[];
  affected_count: number;
  recommendation: string;
}

export interface SupplyDelayOutboundOrder {
  order_number: string;
  customer: string;
  material: string;
  status: string;
  dispatch_risk: "High" | "Medium" | "Low";
  expected_ship_date: string;
  order_date: string;
  outbound_cost: number;
}

export interface SupplyDelayResponse {
  stats: {
    delayed_pos: number;
    risky_outbound: number;
    critical_suppliers: string[];
  };
  delayed_inbound: SupplyDelayPO[];
  risky_outbound: SupplyDelayOutboundOrder[];
  insight: string;
  severity: "critical" | "high" | "medium" | "low";
  recommendations: string[];
  tool_trace: Array<{ tool: string; result_summary: string }>;
  ai_generated: boolean;
  confidence: number;
}

export interface ValidateActionRequest {
  id: string | number;
  source: string;
  priority: string;
  sku: string;
  product_name?: string;
  location: string;
  issue?: string;
  impact?: string;
  suggested?: string;
  status?: string;
  // Inbound-specific
  po_number?: string;
  supplier?: string;
  material?: string;
  // Outbound-specific
  order_number?: string;
  customer?: string;
}

export interface ValidateActionResponse {
  status: "safe" | "warning" | "blocked";
  verdict: string;
  reasoning: string;
  /** Present when someone must be notified (e.g. "Stock Inventory Manager") */
  notification?: string;
  /** Present for Inventory transfer cases — the source warehouse */
  source_location?: string;
}

export interface ValidateApproveRequest {
  sku: string;
  location: string;
  issue?: string;
  suggested?: string;
  priority: string;
  impact?: string;
  source: string;
  product_name?: string;
  // Inbound-specific
  po_number?: string;
  supplier?: string;
  material?: string;
  // Outbound-specific
  order_number?: string;
  customer?: string;
}

export interface ValidateApproveResponse {
  approved: boolean;
  message: string;
  validation: {
    status: "safe" | "warning" | "blocked";
    verdict: string;
    reasoning: string;
    notification?: string;
    source: string;
  };
  approval: {
    success: boolean;
    source: string;
    effects: Record<string, string>;
    message: string;
  } | null;
}
