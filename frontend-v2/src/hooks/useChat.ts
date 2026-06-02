import { useCallback, useRef, useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { chatApi } from '@/api';
import type { ChatMessage, ConversationSummary } from '@/api';

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const HISTORY_KEY = ['chat', 'history'] as const;

export function useChat() {
  const queryClient = useQueryClient();

  /* ---- server-side history ---- */
  const historyQuery = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: () => chatApi.getHistory({ limit: 50 }),
  });

  const serverConversations: ConversationSummary[] = historyQuery.data?.conversations ?? [];

  /* ---- local state for active conversation ---- */
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  /* ---- load conversation messages when switching ---- */
  const selectConversation = useCallback(async (id: string) => {
    setActiveId(id);
    setIsLoading(true);
    try {
      const conv = await chatApi.getConversation(id);
      setMessages(conv.messages);
    } catch {
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /* ---- streaming send ---- */
  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: trimmed,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMessage]);

      const conversationId = activeId ?? undefined;
      setIsLoading(true);

      // Placeholder assistant message for streaming
      const assistantId = createId();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setStreamingMessageId(assistantId);

      try {
        let resolvedConvId = conversationId;
        const stream = chatApi.sendMessageStream({ message: trimmed, conversationId });

        for await (const event of stream) {
          if (event.type === 'meta' && event.conversationId) {
            resolvedConvId = event.conversationId;
            if (!activeId) setActiveId(resolvedConvId);
          }
          if (event.type === 'chunk') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + event.content } : m,
              ),
            );
          }
        }

        // Refresh history sidebar
        await queryClient.invalidateQueries({ queryKey: HISTORY_KEY });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : 'Unknown error';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `Sorry, something went wrong. ${errMsg}` } : m,
          ),
        );
      } finally {
        setIsLoading(false);
        setStreamingMessageId(null);
      }
    },
    [activeId, queryClient],
  );

  /* ---- new chat ---- */
  const startNewChat = useCallback(() => {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setStreamingMessageId(null);
  }, []);

  /* ---- delete ---- */
  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await chatApi.deleteConversation(id);
      } catch {
        // delete locally even if server fails
      }
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      await queryClient.invalidateQueries({ queryKey: HISTORY_KEY });
    },
    [activeId, queryClient],
  );

  return {
    conversations: serverConversations,
    activeId,
    messages,
    sendMessage,
    startNewChat,
    selectConversation,
    deleteConversation,
    isLoading,
    streamingMessageId,
    isHistoryLoading: historyQuery.isLoading,
  };
}
