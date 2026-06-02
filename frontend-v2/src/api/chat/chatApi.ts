import { env } from "@/constants";
import { axiosInstance } from "@/lib";

import type {
  AnalyzeResponse,
  ChatHistoryParams,
  RootCauseResponse,
  SupplyDelayResponse,
  ValidateActionRequest,
  ValidateActionResponse,
  ValidateApproveRequest,
  ValidateApproveResponse,
  ChatHistoryResponse,
  ChatMessage,
  Conversation,
  SearchChatsParams,
  SearchChatsResponse,
  SendMessagePayload,
  SuggestionsResponse,
} from "./chat.types";

const BASE = "/api/agents";

export const chatApi = {
  /* ---- Chat history ---- */

  /** Fetch paginated conversation list (most recent first) */
  getHistory: async (
    params: ChatHistoryParams = {},
  ): Promise<ChatHistoryResponse> => {
    const { data } = await axiosInstance.get<ChatHistoryResponse>(
      `${BASE}/history`,
      { params },
    );
    return data;
  },

  /** Fetch a single conversation with all messages */
  getConversation: async (id: string): Promise<Conversation> => {
    const { data } = await axiosInstance.get<Conversation>(
      `${BASE}/history/${id}`,
    );
    return data;
  },

  /** Delete a conversation */
  deleteConversation: async (id: string): Promise<void> => {
    await axiosInstance.delete(`${BASE}/history/${id}`);
  },

  /* ---- Search ---- */

  /** Search conversations by query string */
  searchChats: async (
    params: SearchChatsParams,
  ): Promise<SearchChatsResponse> => {
    const { data } = await axiosInstance.get<SearchChatsResponse>(
      `${BASE}/search`,
      { params },
    );
    return data;
  },

  /* ---- Streaming chat ---- */

  /**
   * Send a message and receive a streamed response via SSE.
   * Returns an async generator that yields content chunks as they arrive.
   */
  sendMessageStream: async function* (
    payload: SendMessagePayload,
  ): AsyncGenerator<{
    type: "chunk" | "meta";
    content: string;
    conversationId?: string;
  }> {
    const token = localStorage.getItem("access_token");
    const baseUrl = env.API_BASE_URL;
    const url = `${baseUrl}${BASE}/stream`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Chat request failed: ${String(response.status)}`);
    }

    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error("No response body");

    const decoder = new TextDecoder();
    let buffer = "";

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep the last potentially-incomplete line in the buffer
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);
          if (data === "[DONE]") return;

          try {
            const parsed = JSON.parse(data) as {
              type?: string;
              content?: string;
              conversationId?: string;
            };
            yield {
              type: parsed.type === "meta" ? "meta" : "chunk",
              content: parsed.content ?? "",
              conversationId: parsed.conversationId,
            };
          } catch {
            // Skip malformed SSE data
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },

  /* ---- Legacy non-streaming (kept for fallback) ---- */

  /** Send a message and receive the full assistant response */
  sendMessage: async (payload: SendMessagePayload): Promise<ChatMessage> => {
    const { data } = await axiosInstance.post<ChatMessage>(BASE, payload);
    return data;
  },

  /* ---- Suggestions ---- */

  /** Fetch welcome screen suggestions */
  getSuggestions: async (): Promise<SuggestionsResponse> => {
    const { data } = await axiosInstance.get<SuggestionsResponse>(
      `${BASE}/suggestions`,
    );
    return data;
  },

  /* ---- Analyze ---- */

  /** Run the inventory-health analysis agent (auto-called on Inventory page load) */
  analyze: async (): Promise<AnalyzeResponse> => {
    const { data } = await axiosInstance.post<AnalyzeResponse>(
      `${BASE}/analyze`,
      {
        query:
          "Analyze current inventory health. Which SKUs are at critical stockout risk, which locations are most exposed, and what immediate actions should be taken?",
      },
    );
    return data;
  },

  /** Fetch root-cause analysis for a specific warehouse location */
  getRootCause: async (location: string): Promise<RootCauseResponse> => {
    const { data } = await axiosInstance.get<RootCauseResponse>(
      `${BASE}/root-cause/${encodeURIComponent(location)}`,
    );
    return data;
  },

  /** Fetch current supply-delay analysis from the agent */
  getSupplyDelay: async (): Promise<SupplyDelayResponse> => {
    const { data } = await axiosInstance.get<SupplyDelayResponse>(
      `${BASE}/supply-delay`,
    );
    return data;
  },

  /** Validate a recommended action using the AI agent */
  validateAction: async (
    payload: ValidateActionRequest,
  ): Promise<ValidateActionResponse> => {
    const { data } = await axiosInstance.post<ValidateActionResponse>(
      `/api/actions/validate`,
      payload,
    );
    return data;
  },

  /** Approve a validated action — applies the change and returns effects */
  validateApprove: async (
    payload: ValidateApproveRequest,
  ): Promise<ValidateApproveResponse> => {
    const { data } = await axiosInstance.post<ValidateApproveResponse>(
      `/api/actions/validate-approve`,
      payload,
    );
    return data;
  },
};
