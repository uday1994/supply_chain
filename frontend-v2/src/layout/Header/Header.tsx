import { useState } from 'react';

import LogoutIcon from '@mui/icons-material/Logout';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Link, useLocation } from 'react-router-dom';

import { env, ROUTES } from '@/constants';

const NAV_ITEMS = [
  { label: 'Overview', href: ROUTES.HOME },
  { label: 'Global Tracker', href: ROUTES.GLOBAL_TRACKER },
  { label: 'Inventory', href: '/inventory' },
  { label: 'Supply Tracker', href: '/supply-tracker' },
  { label: 'Actions', href: ROUTES.ACTIONS },
] as const;

interface HeaderProps {
  userName?: string;
}

export function Header({ userName = 'Username' }: HeaderProps) {
  const location = useLocation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const menuOpen = Boolean(anchorEl);

  const handleProfileClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    handleMenuClose();
    // TODO: wire up actual logout logic
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{ bgcolor: '#1a2230', borderBottom: 1, borderColor: 'divider' }}
    >
      <Container maxWidth="xl">
        <Toolbar disableGutters sx={{ position: 'relative' }}>
          {/* Logo + App Name */}
          <Box
            component={Link}
            to={ROUTES.HOME}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              textDecoration: 'none',
              color: 'inherit',
            }}
          >
            <Box
              component="img"
              src="/logo.svg"
              alt={`${env.APP_NAME} logo`}
              sx={{ width: 48, height: 48, padding: '6px', borderRadius: '10px', bgcolor: '#1a2230' }}
            />
            <Typography variant="h6" noWrap sx={{ fontWeight: 700 }}>
              {env.APP_NAME}
            </Typography>
          </Box>

          {/* Nav items — absolutely centered */}
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
            }}
          >
            {NAV_ITEMS.map(({ label, href }) => {
              const active = location.pathname === href;
              return (
                <Button
                  key={label}
                  component={Link}
                  to={href}
                  sx={{
                    color: active ? '#fff' : 'rgba(255,255,255,0.9)',
                    fontWeight: active ? 700 : 500,
                    fontSize: 14,
                    textTransform: 'none',
                    px: 1.5,
                    borderRadius: 2,
                    borderBottom: active ? '2px solid' : '2px solid transparent',
                    borderColor: active ? 'primary.main' : 'transparent',
                    '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,0.08)' },
                  }}
                >
                  {label}
                </Button>
              );
            })}

          </Box>

          <Box sx={{ flexGrow: 1 }} />

          {/* Upload Data button */}
          <Button
            variant="contained"
            component={Link}
            to={ROUTES.UPLOAD}
            startIcon={<UploadFileIcon />}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: 14,
              borderRadius: 2,
              mr: 2,
              px: 2.5,
            }}
          >
            Upload Data
          </Button>

          {/* Profile chip + menu */}
          <Chip
            avatar={
              <Avatar sx={{ bgcolor: 'primary.dark' }}>
                <PersonOutlineIcon sx={{ color: '#fff', fontSize: 16 }} />
              </Avatar>
            }
            label={userName
              .split(' ')
              .slice(0, 2)
              .map((n) => n.charAt(0).toUpperCase())
              .join('')}
            onClick={handleProfileClick}
            aria-label="profile menu"
            aria-controls={menuOpen ? 'profile-menu' : undefined}
            aria-haspopup="true"
            aria-expanded={menuOpen ? 'true' : undefined}
            sx={{
              bgcolor: '#263040',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              height: 36,
              borderRadius: 18,
              px: 0.5,
              cursor: 'pointer',
              '&:hover': { bgcolor: '#3a4a60' },
              '& .MuiChip-avatar': { width: 28, height: 28 },
            }}
          />

          <Menu
            id="profile-menu"
            anchorEl={anchorEl}
            open={menuOpen}
            onClose={handleMenuClose}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            slotProps={{ paper: { sx: { mt: 1, minWidth: 160 } } }}
          >
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
