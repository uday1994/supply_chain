import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';

const bounce = keyframes`
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-4px); }
`;

export function TypingIndicator() {
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 2,
        maxWidth: '96%',
        width: '100%',
        mx: 'auto',
        px: 2,
        py: 1.5,
      }}
    >
      <Avatar sx={{ width: 32, height: 32, mt: 0.5, bgcolor: '#1a1a1a', flexShrink: 0 }}>
        <SmartToyOutlinedIcon sx={{ fontSize: 18, color: '#01a982' }} />
      </Avatar>

      <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', pt: 1.5 }}>
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: 'text.disabled',
              animation: `${bounce} 1.4s ease-in-out infinite`,
              animationDelay: `${i * 0.16}s`,
            }}
          />
        ))}
      </Box>
    </Box>
  );
}
