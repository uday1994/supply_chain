import { axiosInstance } from "@/lib";

import type {
  AiAnalysisResponse,
  DateRangeParams,
  HeatmapResponse,
  InventorySummaryResponse,
  SkusParams,
  SkusResponse,
} from "./inventory.types";

const BASE = "/api/v1/inventory";

export const inventoryApi = {
  /**
   * GET /api/v1/inventory/summary
   *
   * Returns the four top-of-page status cards:
   * Critical / Low Stock / Healthy / Excess counts and the total SKU count.
   */
  getSummary: async (
    params: DateRangeParams = {},
  ): Promise<InventorySummaryResponse> => {
    const { data } = await axiosInstance.get<InventorySummaryResponse>(
      `${BASE}/summary`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/inventory/skus
   *
   * Returns a paginated, searchable list of SKU rows for the inventory table.
   * Supports free-text search across sku, product, and location.
   * Optional `status` param restricts results to a single SkuStatus bucket.
   */
  getSkus: async (params: SkusParams = {}): Promise<SkusResponse> => {
    const { data } = await axiosInstance.get<SkusResponse>(`${BASE}/skus`, {
      params,
    });
    return data;
  },

  /**
   * GET /api/v1/inventory/ai-analysis
   *
   * Returns the AI Analysis panel content: root cause narrative, confidence
   * score, affected suppliers / locations / customers, and the ranked list of
   * recommended remediation actions.
   */
  getAiAnalysis: async (
    params: DateRangeParams = {},
  ): Promise<AiAnalysisResponse> => {
    const { data } = await axiosInstance.get<AiAnalysisResponse>(
      `${BASE}/ai-analysis`,
      {
        params,
      },
    );
    return data;
  },

  /**
   * GET /api/v1/inventory/heatmap
   *
   * Returns location-level health status for the Inventory Health Heatmap card
   * (simple location → status list) and the full Location × Category matrix
   * used by the detailed heatmap grid.
   */
  getHeatmap: async (
    params: DateRangeParams = {},
  ): Promise<HeatmapResponse> => {
    const { data } = await axiosInstance.get<HeatmapResponse>(
      `${BASE}/heatmap`,
      { params },
    );
    return data;
  },
};
