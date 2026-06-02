import { lazy } from "react";

import { ROUTES } from "@/constants";

/**
 * Lazy imports for all page-level components.
 * Code splitting happens automatically at the route boundary.
 */
const HomePage = lazy(() => import("@/pages/Home/HomePage"));
const InventoryPage = lazy(() => import("@/pages/Inventory/InventoryPage"));
const SupplyTrackerPage = lazy(
  () => import("@/pages/SupplyTracker/SupplyTrackerPage"),
);
const SupplyAgentPage = lazy(
  () => import("@/pages/SupplyTracker/SupplyAgentPage"),
);
const ActionsPage = lazy(() => import("@/pages/Actions/ActionsPage"));
const UploadPage = lazy(() => import("@/pages/Upload/UploadPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFound/NotFoundPage"));

export const routeConfig = [
  { path: ROUTES.HOME, element: HomePage },
  { path: ROUTES.GLOBAL_TRACKER, element: SupplyTrackerPage },
  { path: ROUTES.INVENTORY, element: InventoryPage },
  { path: ROUTES.SUPPLY_TRACKER, element: SupplyAgentPage },
  { path: ROUTES.ACTIONS, element: ActionsPage },
  { path: ROUTES.UPLOAD, element: UploadPage },
  { path: ROUTES.NOT_FOUND, element: NotFoundPage },
] as const;

export type RouteConfig = typeof routeConfig;
