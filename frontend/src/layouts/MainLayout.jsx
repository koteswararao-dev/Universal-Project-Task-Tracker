import { useState } from 'react';
import { Outlet, useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Avatar,
  Menu,
  MenuItem,
  Badge,
  Breadcrumbs,
  Link,
  Divider,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard,
  FolderSpecial,
  Assignment,
  People,
  Assessment,
  CloudUpload,
  Notifications,
  Settings,
  History,
  Brightness4,
  Brightness7,
  Logout,
  ChevronRight,
  ViewKanban,
  CalendarMonth,
  Timeline,
  CheckCircle,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { useThemeMode } from '../contexts/ThemeModeContext';
import { notificationApi } from '../api';
import { APP_NAME, DRAWER_WIDTH, ROLES } from '../constants';

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: <Dashboard />, permissions: ['dashboard.view', 'analytics.view'] },
  { label: 'Projects', path: '/projects', icon: <FolderSpecial /> },
  {
    label: 'Project Tasks',
    path: '/tasks',
    icon: <Assignment />,
    permissions: ['tasks.create', 'tasks.edit'],
    hideForRoles: [ROLES.USER],
  },
  {
    label: 'My Tasks',
    path: '/my-tasks',
    icon: <Assignment />,
    permissions: ['tasks.view_own'],
    roles: [ROLES.USER],
  },
  { label: 'Board', path: '/board', icon: <ViewKanban />, permissions: ['tasks.view_own', 'tasks.create'] },
  { label: 'Calendar', path: '/calendar', icon: <CalendarMonth />, permissions: ['tasks.view_own', 'tasks.create'] },
  { label: 'CSV Import', path: '/csv-import', icon: <CloudUpload />, permissions: ['csv.upload'] },
  { label: 'Users', path: '/users', icon: <People />, permissions: ['users.manage'] },
  { label: 'Reports', path: '/reports', icon: <Assessment />, permissions: ['analytics.view', 'reports.export'] },
  { label: 'Activity', path: '/activity', icon: <Timeline />, permissions: ['audit.view', 'dashboard.view'] },
  { label: 'Notifications', path: '/notifications', icon: <Notifications /> },
  { label: 'Audit Logs', path: '/audit', icon: <History />, permissions: ['audit.view'] },
  { label: 'Settings', path: '/settings', icon: <Settings />, roles: [ROLES.SUPER_ADMIN] },
];

export default function MainLayout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const { user, logout, hasPermission, hasRole } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: unread } = useQuery({
    queryKey: ['unread-count'],
    queryFn: async () => (await notificationApi.unreadCount()).data.data.count,
    refetchInterval: 60000,
  });

  const visibleNav = navItems.filter((item) => {
    if (item.hideForRoles?.length && hasRole(...item.hideForRoles)) return false;
    if (item.roles?.length && !hasRole(...item.roles)) return false;
    if (item.permissions?.length && !hasPermission(...item.permissions)) return false;
    return true;
  });

  const crumbs = location.pathname.split('/').filter(Boolean);

  const drawer = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: 'primary.main',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CheckCircle sx={{ color: '#fff', fontSize: 22 }} />
        </Box>
        <Box>
          <Typography fontWeight={700} fontSize={15} lineHeight={1.2}>
            {APP_NAME}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Task Tracker
          </Typography>
        </Box>
      </Box>

      <List sx={{ flex: 1, px: 1, overflowY: 'auto' }}>
        {visibleNav.map((item) => {
          const active =
            item.path === '/tasks'
              ? location.pathname === '/tasks'
              : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
          return (
            <ListItemButton
              key={item.path}
              component={RouterLink}
              to={item.path}
              selected={active}
              onClick={() => isMobile && setMobileOpen(false)}
              sx={{
                mx: 0.5,
                mb: 0.25,
                borderRadius: 2,
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: '#fff',
                  '& .MuiListItemIcon-root': { color: '#fff' },
                  '&:hover': { bgcolor: 'primary.dark' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: active ? '#fff' : 'text.secondary' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ fontSize: 14, fontWeight: active ? 600 : 500 }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Box display="flex" alignItems="center" gap={1.5} mb={1} p={1.5} bgcolor="action.hover" borderRadius={2}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>
            {user?.first_name?.[0]}
            {user?.last_name?.[0]}
          </Avatar>
          <Box minWidth={0}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.first_name} {user?.last_name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {user?.role?.name || user?.role}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 1, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Breadcrumbs separator={<ChevronRight fontSize="small" />} sx={{ flexGrow: 1 }}>
            <Link component={RouterLink} to="/dashboard" underline="hover" color="inherit">
              Home
            </Link>
            {crumbs.map((c, i) => (
              <Typography
                key={c}
                color={i === crumbs.length - 1 ? 'text.primary' : 'inherit'}
                textTransform="capitalize"
              >
                {c.replace(/-/g, ' ')}
              </Typography>
            ))}
          </Breadcrumbs>
          <Tooltip title="Toggle theme">
            <IconButton onClick={toggleMode} sx={{ mr: 1 }}>
              {mode === 'light' ? <Brightness4 /> : <Brightness7 />}
            </IconButton>
          </Tooltip>
          <IconButton onClick={() => navigate('/notifications')} sx={{ mr: 1 }}>
            <Badge badgeContent={unread || 0} color="error">
              <Notifications />
            </Badge>
          </IconButton>
          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
            <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>
              {user?.first_name?.[0]}
              {user?.last_name?.[0]}
            </Avatar>
          </IconButton>
          <Menu anchorEl={anchorEl} open={!!anchorEl} onClose={() => setAnchorEl(null)}>
            <MenuItem disabled>
              <Typography variant="body2">
                {user?.first_name} {user?.last_name}
              </Typography>
            </MenuItem>
            <MenuItem disabled>
              <Typography variant="caption" color="text.secondary">
                {user?.email}
              </Typography>
            </MenuItem>
            <Divider />
            <MenuItem
              onClick={async () => {
                setAnchorEl(null);
                await logout();
                navigate('/login');
              }}
            >
              <ListItemIcon>
                <Logout fontSize="small" />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, md: 3 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: 8,
          minHeight: '100vh',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
