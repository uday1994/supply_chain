import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

import SendIcon from '@mui/icons-material/Send';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  disabled = false,
  placeholder = 'Message assistant...',
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <Box sx={{ maxWidth: '96%', width: '100%', mx: 'auto', px: 2, pb: 1 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
          px: 2,
          py: 1,
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
          '&:focus-within': {
            borderColor: 'primary.main',
            boxShadow: '0 2px 12px rgba(1,169,130,0.15)',
          },
        }}
      >
        <InputBase
          inputRef={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          multiline
          maxRows={6}
          sx={{
            flexGrow: 1,
            fontSize: 14,
            lineHeight: 1.5,
            '& .MuiInputBase-input': { py: 0.75 },
          }}
        />

        <IconButton
          onClick={handleSend}
          disabled={!canSend}
          size="small"
          aria-label="send message"
          sx={{
            bgcolor: canSend ? 'primary.main' : 'action.disabledBackground',
            color: canSend ? '#fff' : 'action.disabled',
            width: 34,
            height: 34,
            '&:hover': { bgcolor: canSend ? 'primary.dark' : undefined },
            transition: 'background-color 0.2s',
          }}
        >
          <SendIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>

      <Box sx={{ textAlign: 'center', mt: 0.25 }}>
        <Box component="span" sx={{ fontSize: 10, color: 'text.disabled', lineHeight: 1 }}>
          AI can make mistakes. Consider checking important information.
        </Box>
      </Box>
    </Box>
  );
}
