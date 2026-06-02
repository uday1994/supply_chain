import { axiosInstance } from "@/lib";

import type {
  ConnectionsParams,
  ConnectionsResponse,
  ScenariosResponse,
} from "./supplyTracker.types";

const BASE = "/api/v1/supply-tracker";

export const supplyTrackerApi = {
  /**
   * GET /api/v1/supply-tracker/scenarios
   *
   * Returns the list of named scenario presets available on the map.
   * Use the returned `id` values as the `scenarioId` param in `getConnections`.
   */
  getScenarios: async (): Promise<ScenariosResponse> => {
    const { data } = await axiosInstance.get<ScenariosResponse>(
      `${BASE}/scenarios`,
    );
    return data;
  },

  /**
   * GET /api/v1/supply-tracker/connections
   *
   * Returns all flow connections (with embedded src/tgt node data) for the
   * requested scenario. Powers the map polylines, node markers, sidebar
   * listing, Sites dropdown, and the Active Inventory & Fleet stat row.
   *
   * Optional filters:
   *   - `scenarioId`  load a specific preset (default: "electronicsChain")
   *   - `type`        restrict to "inbound" or "outbound" flows
   *   - `nodeRole`    only connections involving nodes with the given role
   *   - `node`        only connections touching the named node (used when
   *                   the user selects a site from the Sites dropdown)
   */
  getConnections: async (
    params: ConnectionsParams = {},
  ): Promise<ConnectionsResponse> => {
    const { data } = await axiosInstance.get<ConnectionsResponse>(
      `${BASE}/connections`,
      {
        params,
      },
    );
    return data;
  },
};
