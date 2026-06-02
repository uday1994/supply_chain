import type { ComponentType } from 'react';

import ArchitectureOutlinedIcon from '@mui/icons-material/ArchitectureOutlined';
import CodeOutlinedIcon from '@mui/icons-material/CodeOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';

import { chatApi } from '@/api';
import type { Suggestion } from '@/api';

const iconMap: Record<string, ComponentType<SvgIconProps>> = {
  lightbulb: LightbulbOutlinedIcon,
  code: CodeOutlinedIcon,
  compare: CompareArrowsOutlinedIcon,
  edit: EditOutlinedIcon,
  rocket: RocketLaunchOutlinedIcon,
  architecture: ArchitectureOutlinedIcon,
};

interface WelcomeScreenProps {
  onSuggestionClick: (text: string) => void;
}

export function WelcomeScreen({ onSuggestionClick }: WelcomeScreenProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['chat', 'suggestions'],
    queryFn: () => chatApi.getSuggestions(),
    staleTime: 5 * 60 * 1000,
  });

  const suggestions: Suggestion[] = data?.suggestions ?? [];

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flexGrow: 1,
        gap: 3,
        py: 6,
        px: 2,
      }}
    >
      <Avatar sx={{ width: 56, height: 56, bgcolor: '#1a1a1a' }}>
        <SmartToyOutlinedIcon sx={{ fontSize: 32, color: '#01a982' }} />
      </Avatar>

      <Typography variant="h5" fontWeight={600} color="text.primary" textAlign="center">
        How can I help you today?
      </Typography>

      <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: -1 }}>
        Pick a suggestion or type your own message
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
          gap: 2,
          maxWidth: 720,
          width: '100%',
        }}
      >
        {isLoading ? (
          <Box sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          suggestions.map((item) => {
            const IconComponent = iconMap[item.icon] ?? LightbulbOutlinedIcon;
            return (
              <Box
                key={item.text}
                onClick={() => onSuggestionClick(item.text)}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 3,
                  px: 2.5,
                  py: 2,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    bgcolor: 'action.hover',
                    borderColor: 'primary.main',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 4px 12px rgba(1,169,130,0.12)',
                  },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <IconComponent sx={{ fontSize: 20, color: 'primary.main' }} />
                  <Chip
                    label={item.category}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      bgcolor: 'action.selected',
                      color: 'text.secondary',
                    }}
                  />
                </Box>
                <Typography
                  variant="body2"
                  sx={{ color: 'text.primary', lineHeight: 1.5, fontSize: 13 }}
                >
                  {item.text}
                </Typography>
              </Box>
            );
          })
        )}
      </Box>
    </Box>
  );
}
