import { axiosInstance } from "@/lib";

import type { ActionsParams, ActionsResponse } from "./actions.types";

const BASE = "/api/v1/actions";

export const actionsApi = {
  /**
   * GET /api/v1/actions
   *
   * Returns a paginated, filterable list of action items together with
   * aggregated summary counters. The summary always reflects the full
   * unfiltered dataset so the header chips and category badge counts
   * stay accurate regardless of the active filter.
   *
   * Supports optional filtering by category, priority, overdue flag,
   * page index, and page size.
   */
  getActions: async (params: ActionsParams = {}): Promise<ActionsResponse> => {
    const { data } = await axiosInstance.get<ActionsResponse>(BASE, { params });
    return data;
  },
};
