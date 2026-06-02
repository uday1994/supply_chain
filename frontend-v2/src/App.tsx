import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import { ThemeProvider, useTheme } from '@mui/material/styles';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { BrowserRouter } from 'react-router-dom';

import { env } from '@/constants';
import { useThemeMode } from '@/hooks';
import { queryClient } from '@/lib';
import { AppRoutes } from '@/routes';
import { darkTheme, globalStyles, lightTheme } from '@/styles';

/**
 * Inner component so we can access the MUI theme for globalStyles.
 */
function ThemedApp() {
  const theme = useTheme();
  return (
    <>
      <CssBaseline />
      <GlobalStyles styles={globalStyles(theme)} />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </>
  );
}

/**
 * Root application component.
 * Provides: MUI theme, React Query, React Router.
 */
export default function App() {
  const { mode } = useThemeMode();
  const theme = mode === 'dark' ? darkTheme : lightTheme;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <ThemedApp />
      </ThemeProvider>
      {env.IS_DEVTOOLS_ENABLED && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
