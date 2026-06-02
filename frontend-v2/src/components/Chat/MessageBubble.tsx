import { useState } from 'react';

import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DoneIcon from '@mui/icons-material/Done';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import { keyframes } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { Components } from 'react-markdown';
import Markdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';

import type { ChatMessage } from '@/api/chat/chat.types';

const blink = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
`;

/* ---- Copy button for code blocks ---- */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <IconButton size="small" onClick={handleCopy} sx={{ color: 'grey.400' }}>
      {copied ? <DoneIcon sx={{ fontSize: 16 }} /> : <ContentCopyIcon sx={{ fontSize: 16 }} />}
    </IconButton>
  );
}

/* ---- Markdown component overrides ---- */
const markdownComponents: Components = {
  p: ({ children }) => (
    <Typography variant="body2" sx={{ lineHeight: 1.7, mb: 1, '&:last-child': { mb: 0 } }}>
      {children}
    </Typography>
  ),
  h1: ({ children }) => (
    <Typography variant="h6" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>
      {children}
    </Typography>
  ),
  h2: ({ children }) => (
    <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>
      {children}
    </Typography>
  ),
  h3: ({ children }) => (
    <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 1.5, mb: 0.5 }}>
      {children}
    </Typography>
  ),
  a: ({ href, children }) => (
    <Link href={href} target="_blank" rel="noopener noreferrer" underline="hover">
      {children}
    </Link>
  ),
  ul: ({ children }) => (
    <Box component="ul" sx={{ pl: 2.5, my: 0.5 }}>
      {children}
    </Box>
  ),
  ol: ({ children }) => (
    <Box component="ol" sx={{ pl: 2.5, my: 0.5 }}>
      {children}
    </Box>
  ),
  li: ({ children }) => (
    <Typography component="li" variant="body2" sx={{ lineHeight: 1.7, mb: 0.25 }}>
      {children}
    </Typography>
  ),
  table: ({ children }) => (
    <Box sx={{ overflowX: 'auto', my: 1 }}>
      <Table size="small">{children}</Table>
    </Box>
  ),
  thead: ({ children }) => <TableHead>{children}</TableHead>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children }) => (
    <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem' }}>{children}</TableCell>
  ),
  td: ({ children }) => <TableCell sx={{ fontSize: '0.8rem' }}>{children}</TableCell>,
  blockquote: ({ children }) => (
    <Box
      sx={{
        borderLeft: 3,
        borderColor: 'primary.main',
        pl: 2,
        my: 1,
        color: 'text.secondary',
        fontStyle: 'italic',
      }}
    >
      {children}
    </Box>
  ),
  code: ({ className, children }) => {
    const match = /language-(\w+)/.exec(className ?? '');
    const raw = Array.isArray(children)
      ? children
          .map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
          .join('')
      : typeof children === 'string' || typeof children === 'number'
        ? String(children)
        : '';
    const codeString = raw.replace(/\n$/, '');

    if (match) {
      return (
        <Box sx={{ position: 'relative', my: 1 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              bgcolor: '#282c34',
              color: 'grey.400',
              px: 2,
              py: 0.5,
              borderTopLeftRadius: 8,
              borderTopRightRadius: 8,
              fontSize: '0.75rem',
            }}
          >
            <span>{match[1]}</span>
            <CopyButton text={codeString} />
          </Box>
          <SyntaxHighlighter
            style={oneDark}
            language={match[1]}
            PreTag="div"
            customStyle={{
              margin: 0,
              borderTopLeftRadius: 0,
              borderTopRightRadius: 0,
              borderBottomLeftRadius: 8,
              borderBottomRightRadius: 8,
              fontSize: '0.82rem',
            }}
          >
            {codeString}
          </SyntaxHighlighter>
        </Box>
      );
    }

    return (
      <Box
        component="code"
        sx={{
          bgcolor: 'action.hover',
          px: 0.75,
          py: 0.25,
          borderRadius: 0.5,
          fontSize: '0.82rem',
          fontFamily: 'monospace',
        }}
      >
        {children}
      </Box>
    );
  },
  hr: () => <Box component="hr" sx={{ border: 0, borderTop: 1, borderColor: 'divider', my: 2 }} />,
};

/* ---- Main component ---- */

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
}

export function MessageBubble({ message, isStreaming = false }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '96%',
        width: '100%',
        mx: 'auto',
        px: 2,
        py: 1,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          flexDirection: isUser ? 'row-reverse' : 'row',
          maxWidth: '70%',
        }}
      >
        <Avatar
          sx={{
            width: 32,
            height: 32,
            mt: 0.5,
            bgcolor: isUser ? 'primary.main' : '#1a1a1a',
            flexShrink: 0,
          }}
        >
          {isUser ? (
            <PersonOutlineIcon sx={{ fontSize: 18, color: '#fff' }} />
          ) : (
            <SmartToyOutlinedIcon sx={{ fontSize: 18, color: '#01a982' }} />
          )}
        </Avatar>

        <Box
          sx={{
            minWidth: 0,
            bgcolor: isUser ? 'primary.main' : 'grey.100',
            color: isUser ? '#fff' : 'text.primary',
            borderRadius: 2.5,
            px: 2,
            py: 1.5,
            '& a': { color: isUser ? '#fff' : 'primary.main' },
          }}
        >
          {isUser ? (
            <Typography
              variant="body2"
              sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.7 }}
            >
              {message.content}
            </Typography>
          ) : (
            <>
              {message.content ? (
                <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {message.content}
                </Markdown>
              ) : null}
              {isStreaming && (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-block',
                    width: 2,
                    height: '1.1em',
                    bgcolor: 'text.primary',
                    ml: 0.25,
                    verticalAlign: 'text-bottom',
                    animation: `${blink} 1s step-end infinite`,
                  }}
                />
              )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
