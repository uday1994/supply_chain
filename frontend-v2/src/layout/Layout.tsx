import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import { Outlet, useLocation } from 'react-router-dom';

import { ROUTES } from '@/constants';

// import { Footer } from './Footer/Footer';
import { Header } from './Header/Header';

/**
 * Root layout shell — renders Header, the routed page (via <Outlet />), and Footer.
 */
export function Layout() {
  const { pathname } = useLocation();
  const fullWidth = pathname === ROUTES.GLOBAL_TRACKER;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <Box component="main" sx={{ flexGrow: 1, overflow: 'auto' }}>
        {fullWidth ? (
          <Outlet />
        ) : (
          <Container maxWidth="lg" sx={{ py: 2 }}>
            <Outlet />
          </Container>
        )}
      </Box>
    </Box>
  );
}
