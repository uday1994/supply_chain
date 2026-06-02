import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';

import { ROUTES } from '@/constants';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <Container maxWidth="sm">
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        minHeight="60vh"
        gap={3}
        textAlign="center"
      >
        <Typography variant="h1" fontWeight={700} color="text.disabled">
          404
        </Typography>
        <Typography variant="h5" fontWeight={600}>
          Page Not Found
        </Typography>
        <Typography variant="body1" color="text.secondary">
          The page you are looking for doesn&apos;t exist or has been moved.
        </Typography>
        <Button variant="contained" size="large" onClick={() => navigate(ROUTES.HOME)}>
          Go Home
        </Button>
      </Box>
    </Container>
  );
}
