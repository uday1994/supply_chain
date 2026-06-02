import { axiosInstance } from "@/lib";

import type {
  AgentOverviewResponse,
  DateRangeParams,
  InboundOrdersParams,
  InboundOrdersResponse,
  OutboundOrdersParams,
  OutboundOrdersResponse,
} from "./supplyAgent.types";

const BASE = "/api/v1/supply-agent";

export const supplyAgentApi = {
  /**
   * GET /api/v1/supply-agent/overview
   *
   * Returns all data for the Agent Console tab:
   * - 4 stat cards (delayed POs, at-risk outbound, critical suppliers, immediate actions)
   * - Critical alert narrative (affected suppliers, SKU count, outbound risk count)
   * - Numbered recommended actions list
   * - "Needs Immediate Attention" items with PO, supplier, SKU, ETA, and blocked order
   */
  getOverview: async (
    params: DateRangeParams = {},
  ): Promise<AgentOverviewResponse> => {
    const { data } = await axiosInstance.get<AgentOverviewResponse>(
      `${BASE}/overview`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/supply-agent/inbound
   *
   * Returns paginated inbound purchase orders for the Inbound Orders tab.
   * Supports optional filtering by status and risk level.
   */
  getInboundOrders: async (
    params: InboundOrdersParams = {},
  ): Promise<InboundOrdersResponse> => {
    const { data } = await axiosInstance.get<InboundOrdersResponse>(
      `${BASE}/inbound`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/supply-agent/outbound
   *
   * Returns paginated outbound orders for the Outbound Orders tab.
   * Supports optional filtering by status and risk level.
   */
  getOutboundOrders: async (
    params: OutboundOrdersParams = {},
  ): Promise<OutboundOrdersResponse> => {
    const { data } = await axiosInstance.get<OutboundOrdersResponse>(
      `${BASE}/outbound`,
      {
        params,
      },
    );
    return data;
  },
};
