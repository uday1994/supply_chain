import { axiosInstance } from "@/lib";

import type {
  DateRangeParams,
  DashboardSummaryResponse,
  InboundOverviewResponse,
  InventoryInsightsResponse,
  OutboundOverviewResponse,
} from "./dashboard.types";

const BASE = "/api/v1/dashboard";

export const dashboardApi = {
  /**
   * GET /api/v1/dashboard/summary
   *
   * Returns the four top-level KPI stat cards (critical shortages, inbound
   * delays, outbound at-risk, open actions).
   */
  getSummary: async (
    params: DateRangeParams = {},
  ): Promise<DashboardSummaryResponse> => {
    const { data } = await axiosInstance.get<DashboardSummaryResponse>(
      `${BASE}/summary`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/dashboard/inventory-insights
   *
   * Returns all data for the "Inventory Insights" tab:
   * - Insight KPI cards (active SKUs, top region, top product, buffer index)
   * - Product category distribution (pie chart)
   * - Quarterly demand curve (area chart)
   * - Region map pins (critical shortage counts by city)
   * - Quarterly demand forecasting table
   */
  getInventoryInsights: async (
    params: DateRangeParams = {},
  ): Promise<InventoryInsightsResponse> => {
    const { data } = await axiosInstance.get<InventoryInsightsResponse>(
      `${BASE}/inventory-insights`,
      { params },
    );
    return data;
  },

  /**
   * GET /api/v1/dashboard/inbound
   *
   * Returns all data for the "Inbound Logistics" tab:
   * - Inbound KPI cards (total suppliers, active POs, on-time %, top supplier)
   * - Supplier ordering frequency & reliability list
   * - PO pipeline status breakdown
   */
  getInboundOverview: async (
    params: DateRangeParams = {},
  ): Promise<InboundOverviewResponse> => {
    const { data } = await axiosInstance.get<InboundOverviewResponse>(
      `${BASE}/inbound`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/dashboard/outbound
   *
   * Returns all data for the "Outbound Operations" tab:
   * - Outbound KPI cards (active customers, dispatches, SKU scope, at-risk)
   * - Enterprise customer list with risk scores and fulfilment progress
   * - Weekly shipment volume bar chart data
   */
  getOutboundOverview: async (
    params: DateRangeParams = {},
  ): Promise<OutboundOverviewResponse> => {
    const { data } = await axiosInstance.get<OutboundOverviewResponse>(
      `${BASE}/outbound`,
      {
        params,
      },
    );
    return data;
  },
};
