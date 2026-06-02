import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 0,
      retry: (failureCount, error) => {
        // Do not retry on client errors (4xx).
        if (error instanceof Error) {
          const status = (error as Error & { status?: number }).status;
          if (status !== undefined && status >= 400 && status < 500)
            return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
      gcTime: 0,
    },
  },
});
