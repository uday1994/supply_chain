import { Route, Routes } from 'react-router-dom';

import {
  ActionsPageSkeleton,
  ErrorBoundary,
  GlobalTrackerSkeleton,
  HomePageSkeleton,
  InventoryPageSkeleton,
  PageSkeleton,
  SupplyAgentPageSkeleton,
  SuspenseWrapper,
  UploadPageSkeleton,
} from '@/components';
import { ROUTES } from '@/constants';
import { Layout } from '@/layout';

import { routeConfig } from './routes';

const ROUTE_FALLBACKS: Record<string, React.ReactNode> = {
  [ROUTES.HOME]: <HomePageSkeleton />,
  [ROUTES.GLOBAL_TRACKER]: <GlobalTrackerSkeleton />,
  [ROUTES.INVENTORY]: <InventoryPageSkeleton />,
  [ROUTES.SUPPLY_TRACKER]: <SupplyAgentPageSkeleton />,
  [ROUTES.ACTIONS]: <ActionsPageSkeleton />,
  [ROUTES.UPLOAD]: <UploadPageSkeleton />,
};

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {routeConfig.map(({ path, element: Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <ErrorBoundary>
                <SuspenseWrapper fallback={ROUTE_FALLBACKS[path] ?? <PageSkeleton />}>
                  <Page />
                </SuspenseWrapper>
              </ErrorBoundary>
            }
          />
        ))}
      </Route>
    </Routes>
  );
}
