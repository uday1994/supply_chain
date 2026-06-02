import { useQuery } from '@tanstack/react-query';

import { chatApi } from '@/api';
import type { SearchChatsResponse } from '@/api';

import { useDebounce } from './useDebounce';

/**
 * Debounced search hook.
 * - Empty query → fetches recent conversations via history endpoint.
 * - Non-empty query → calls the search endpoint after debounce.
 */
export function useChatSearch(query: string, enabled: boolean) {
  const debouncedQuery = useDebounce(query, 400);

  const isSearching = debouncedQuery.trim().length > 0;

  /** Recent conversations when no search query */
  const recentQuery = useQuery({
    queryKey: ['chat', 'search', 'recent'],
    queryFn: async (): Promise<SearchChatsResponse> => {
      const history = await chatApi.getHistory({ limit: 20 });
      return {
        results: history.conversations.map((c) => ({
          conversation: c,
          snippets: [],
        })),
        total: history.total,
      };
    },
    enabled: enabled && !isSearching,
  });

  /** Search results when there's a query */
  const searchQuery = useQuery({
    queryKey: ['chat', 'search', debouncedQuery],
    queryFn: () => chatApi.searchChats({ query: debouncedQuery, limit: 20 }),
    enabled: enabled && isSearching,
  });

  return {
    results: isSearching ? (searchQuery.data?.results ?? []) : (recentQuery.data?.results ?? []),
    isLoading: isSearching ? searchQuery.isLoading : recentQuery.isLoading,
    isSearching,
    debouncedQuery,
  };
}
