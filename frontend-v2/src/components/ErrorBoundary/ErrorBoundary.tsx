import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

interface Props {
  children: ReactNode;
  /** Custom fallback UI. Receives error + reset fn. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Class-based Error Boundary that catches rendering errors in its subtree.
 *
 * Usage:
 *   <ErrorBoundary>
 *     <SomeComponent />
 *   </ErrorBoundary>
 *
 * With custom fallback:
 *   <ErrorBoundary fallback={(err, reset) => <MyFallback error={err} onReset={reset} />}>
 *     <SomeComponent />
 *   </ErrorBoundary>
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Replace with your preferred error-reporting service (Sentry, Datadog, …)
    console.error('[ErrorBoundary] Uncaught error:', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    const { hasError, error } = this.state;
    const { children, fallback } = this.props;

    if (!hasError || !error) return children;

    if (fallback) return fallback(error, this.handleReset);

    return (
      <Box
        role="alert"
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        gap={2}
        p={4}
        minHeight="200px"
      >
        <Typography variant="h5" color="error" fontWeight={600}>
          Something went wrong
        </Typography>
        <Typography variant="body2" color="text.secondary" textAlign="center" maxWidth={480}>
          {error.message}
        </Typography>
        <Button variant="contained" onClick={this.handleReset}>
          Try again
        </Button>
      </Box>
    );
  }
}
