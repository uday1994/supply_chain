import { useEffect, useRef } from 'react';

import Box from '@mui/material/Box';

import type { ChatMessage } from '@/api/chat/chat.types';

import { ChatInput } from './ChatInput';
import { MessageBubble } from './MessageBubble';
import { WelcomeScreen } from './WelcomeScreen';

interface ChatWindowProps {
  messages: ChatMessage[];
  isLoading: boolean;
  streamingMessageId: string | null;
  onSend: (message: string) => void;
}

export function ChatWindow({ messages, isLoading, streamingMessageId, onSend }: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Scrollable message area */}
      <Box
        ref={scrollRef}
        sx={{
          flexGrow: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {hasMessages ? (
          <Box sx={{ py: 2 }}>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isStreaming={msg.id === streamingMessageId}
              />
            ))}
          </Box>
        ) : (
          <WelcomeScreen onSuggestionClick={onSend} />
        )}
      </Box>

      {/* Input pinned at bottom */}
      <ChatInput onSend={onSend} disabled={isLoading} />
    </Box>
  );
}
