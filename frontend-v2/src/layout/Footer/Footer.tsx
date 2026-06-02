import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { env } from '@/constants';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <Box component="footer" sx={{ mt: 'auto', py: 3, bgcolor: 'background.paper' }}>
      <Divider />
      <Container maxWidth="xl">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          pt={2}
        >
          <Typography variant="body2" color="text.secondary">
            © {year} {env.APP_NAME}. All rights reserved.
          </Typography>
          <Stack direction="row" spacing={2}>
            <Link href="#" variant="body2" color="text.secondary">
              Privacy Policy
            </Link>
            <Link href="#" variant="body2" color="text.secondary">
              Terms of Service
            </Link>
            <Link href="#" variant="body2" color="text.secondary">
              Contact
            </Link>
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
