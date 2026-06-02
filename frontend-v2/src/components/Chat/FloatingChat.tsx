import { useState } from 'react';

import CloseIcon from '@mui/icons-material/Close';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { keyframes } from '@mui/material/styles';

import { useChat } from '@/hooks';
import { ChatWindow } from './ChatWindow';
import { TypingIndicator } from './TypingIndicator';

const slideUp = keyframes`
  from { opacity: 0; transform: translateY(16px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0)    scale(1); }
`;

/** Inner panel — only mounts when open, so useChat only fires then */
function ChatPanel({ onClose }: { onClose: () => void }) {
  const { messages, isLoading, streamingMessageId, sendMessage } = useChat();

  return (
    <Paper
      elevation={8}
      sx={{
        position: 'fixed',
        bottom: 88,
        right: 24,
        width: { xs: 'calc(100vw - 48px)', sm: 400 },
        height: { xs: 520, sm: 560 },
        borderRadius: 3,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        zIndex: 1400,
        animation: `${slideUp} 0.22s ease`,
        boxShadow: '0 8px 40px rgba(0,0,0,0.22)',
      }}
    >
      {/* Header bar */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1.2,
          bgcolor: '#1a2230',
          flexShrink: 0,
        }}
      >
        <SmartToyOutlinedIcon sx={{ color: '#01a982', fontSize: 22 }} />
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="subtitle2" sx={{ color: '#fff', fontWeight: 700, lineHeight: 1.2 }}>
            AI Supply Assistant
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>
            Ask anything about your supply chain
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} sx={{ color: 'rgba(255,255,255,0.7)' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Chat area */}
      <Box sx={{ flexGrow: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <ChatWindow
          messages={messages}
          isLoading={isLoading}
          streamingMessageId={streamingMessageId}
          onSend={sendMessage}
        />
        {isLoading && <TypingIndicator />}
      </Box>
    </Paper>
  );
}

export function FloatingChat() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && <ChatPanel onClose={() => setOpen(false)} />}

      <Tooltip title="AI Supply Assistant" placement="left">
        <Badge
          color="error"
          variant="dot"
          invisible={open}
          sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1400 }}
        >
          <Fab
            onClick={() => setOpen((o) => !o)}
            sx={{
              bgcolor: open ? '#263040' : '#01a982',
              color: '#fff',
              width: 56,
              height: 56,
              boxShadow: '0 4px 20px rgba(1,169,130,0.45)',
              '&:hover': { bgcolor: open ? '#1a2230' : '#00875a' },
              transition: 'background-color 0.2s',
            }}
          >
            {open ? <CloseIcon /> : <SmartToyOutlinedIcon sx={{ fontSize: 26 }} />}
          </Fab>
        </Badge>
      </Tooltip>
    </>
  );
}
