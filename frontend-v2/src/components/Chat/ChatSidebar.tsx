import { type ReactNode, useState } from 'react';

import AddIcon from '@mui/icons-material/Add';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import type { ConversationSummary, SearchResult } from '@/api/chat/chat.types';

const SIDEBAR_WIDTH = 280;

function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${String(diffMins)}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${String(diffHrs)}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${String(diffDays)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function highlightText(text: string, query: string): ReactNode {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part) ? (
      <Box
        component="mark"
        key={i}
        sx={{ bgcolor: 'warning.light', color: 'text.primary', borderRadius: 0.5, px: 0.25 }}
      >
        {part}
      </Box>
    ) : (
      part
    ),
  );
}

interface ChatSidebarProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  collapsed: boolean;
  onToggle: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  /* search props */
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchResults: SearchResult[];
  isSearchLoading: boolean;
}

export function ChatSidebar({
  conversations,
  activeId,
  collapsed,
  onToggle,
  onNewChat,
  onSelect,
  onDelete,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearchLoading,
}: ChatSidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  const handleSearchSelect = (id: string) => {
    onSelect(id);
    setSearchOpen(false);
    onSearchQueryChange('');
  };

  const handleCloseSearch = () => {
    setSearchOpen(false);
    onSearchQueryChange('');
  };

  return (
    <>
      <Box
        sx={{
          width: collapsed ? 56 : SIDEBAR_WIDTH,
          minWidth: collapsed ? 56 : SIDEBAR_WIDTH,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: 'grey.50',
          transition: 'width 0.2s ease, min-width 0.2s ease',
          overflow: 'hidden',
        }}
      >
        {/* Title row: "Conversations" + collapse toggle */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            px: 1.5,
            py: 1.5,
          }}
        >
          {!collapsed && (
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              Conversations
            </Typography>
          )}
          <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <IconButton onClick={onToggle} size="small">
              {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
            </IconButton>
          </Tooltip>
        </Box>

        {/* New Chat button */}
        <Box sx={{ px: 1, pb: 0.5 }}>
          {!collapsed ? (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={onNewChat}
              size="small"
              fullWidth
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              New Chat
            </Button>
          ) : (
            <Tooltip title="New Chat" placement="right">
              <IconButton
                onClick={onNewChat}
                size="small"
                color="primary"
                sx={{ mx: 'auto', display: 'flex' }}
              >
                <AddIcon />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Search Chat button */}
        <Box sx={{ px: 1, pb: 1 }}>
          {!collapsed ? (
            <Button
              variant="outlined"
              startIcon={<SearchIcon />}
              onClick={() => setSearchOpen(true)}
              size="small"
              fullWidth
              sx={{ textTransform: 'none', fontWeight: 500, mt: 0.5 }}
            >
              Search Chat
            </Button>
          ) : (
            <Tooltip title="Search Chat" placement="right">
              <IconButton
                onClick={() => setSearchOpen(true)}
                size="small"
                sx={{ mx: 'auto', display: 'flex' }}
              >
                <SearchIcon />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Conversation list */}
        <List sx={{ flexGrow: 1, overflowY: 'auto', px: 0.5 }} dense>
          {conversations.map((conv: ConversationSummary) => (
            <ListItemButton
              key={conv.id}
              selected={conv.id === activeId}
              onClick={() => onSelect(conv.id)}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                py: collapsed ? 1 : 0.75,
                justifyContent: collapsed ? 'center' : 'flex-start',
              }}
            >
              {collapsed ? (
                <Tooltip title={conv.title} placement="right">
                  <ChatBubbleOutlineIcon fontSize="small" />
                </Tooltip>
              ) : (
                <>
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <ChatBubbleOutlineIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={conv.title}
                    secondary={formatTimestamp(conv.updatedAt)}
                    slotProps={{
                      primary: {
                        noWrap: true,
                        fontSize: '0.85rem',
                      },
                      secondary: {
                        noWrap: true,
                        fontSize: '0.7rem',
                      },
                    }}
                  />
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                    sx={{
                      opacity: 0,
                      '.MuiListItemButton-root:hover &': { opacity: 1 },
                      transition: 'opacity 0.15s',
                    }}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </>
              )}
            </ListItemButton>
          ))}
          {!collapsed && conversations.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: 2 }}>
              No conversations yet
            </Typography>
          )}
        </List>
      </Box>

      {/* Search Chat Modal */}
      <Dialog open={searchOpen} onClose={handleCloseSearch} maxWidth="md" fullWidth>
        <DialogTitle
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}
        >
          Search Conversations
          <IconButton size="small" onClick={handleCloseSearch}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 0 }}>
          <TextField
            size="medium"
            placeholder="Type to search…"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            fullWidth
            sx={{ mb: 1 }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: isSearchLoading ? (
                  <InputAdornment position="end">
                    <CircularProgress size={18} />
                  </InputAdornment>
                ) : null,
              },
            }}
          />
          {!searchQuery.trim() && (
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
              Recent conversations
            </Typography>
          )}
          <List dense sx={{ maxHeight: 400, overflowY: 'auto' }}>
            {searchResults.map(({ conversation: conv, snippets }) => (
              <Box key={conv.id}>
                <ListItemButton
                  selected={conv.id === activeId}
                  onClick={() => handleSearchSelect(conv.id)}
                  sx={{ borderRadius: 1, mb: 0.5, p: 1, alignItems: 'flex-start' }}
                >
                  <ListItemIcon sx={{ minWidth: 32, mt: 0.5 }}>
                    <ChatBubbleOutlineIcon fontSize="small" />
                  </ListItemIcon>
                  <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: 1,
                      }}
                    >
                      <Typography
                        variant="body2"
                        noWrap
                        sx={{ fontWeight: 600, fontSize: '0.85rem' }}
                      >
                        {highlightText(conv.title, searchQuery)}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ flexShrink: 0, fontSize: '0.7rem' }}
                      >
                        {formatTimestamp(conv.updatedAt)}
                      </Typography>
                    </Box>
                    {snippets.length > 0 &&
                      snippets.slice(0, 2).map((s, idx) => (
                        <Typography
                          key={idx}
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            fontSize: '0.78rem',
                            mt: 0.25,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.4,
                          }}
                        >
                          <Box
                            component="span"
                            sx={{ fontWeight: 600, mr: 0.5, fontSize: '0.7rem' }}
                          >
                            {s.role === 'user' ? 'You:' : 'AI:'}
                          </Box>
                          {highlightText(s.content, searchQuery)}
                        </Typography>
                      ))}
                  </Box>
                </ListItemButton>
                <Divider sx={{ mx: 1 }} />
              </Box>
            ))}
            {!isSearchLoading && searchResults.length === 0 && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: 'center', py: 2 }}
              >
                {searchQuery.trim() ? 'No matching chats' : 'No conversations yet'}
              </Typography>
            )}
          </List>
        </DialogContent>
      </Dialog>
    </>
  );
}
