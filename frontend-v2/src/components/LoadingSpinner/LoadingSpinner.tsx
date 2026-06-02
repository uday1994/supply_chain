import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';

interface LoadingSpinnerProps {
  /** Message shown below the spinner */
  message?: string;
  /** Fill the full available height */
  fullHeight?: boolean;
  size?: number;
}

export function LoadingSpinner({ message, fullHeight = false, size = 40 }: LoadingSpinnerProps) {
  return (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap={2}
      p={4}
      sx={{ minHeight: fullHeight ? '100vh' : 200 }}
    >
      <CircularProgress size={size} />
      {message && (
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      )}
    </Box>
  );
}
