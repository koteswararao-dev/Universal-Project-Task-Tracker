import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  Assignment,
  CheckCircle,
  HourglassEmpty,
  PlayCircle,
  Block,
  WarningAmber,
  PriorityHigh,
  LowPriority,
  Groups,
  FolderSpecial,
} from '@mui/icons-material';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import { dashboardApi, projectApi } from '../../api';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../constants';

const COLORS = ['#1565c0', '#00838f', '#ed6c02', '#d32f2f', '#2e7d32', '#6a1b9a', '#455a64', '#f9a825'];

const cardMeta = [
  { key: 'totalTasks', label: 'Total Tasks', icon: <Assignment />, color: '#1565c0' },
  { key: 'completed', label: 'Completed', icon: <CheckCircle />, color: '#2e7d32' },
  { key: 'pending', label: 'Pending', icon: <HourglassEmpty />, color: '#0288d1' },
  { key: 'inProgress', label: 'In Progress', icon: <PlayCircle />, color: '#ed6c02' },
  { key: 'blocked', label: 'On Hold / Blocked', icon: <Block />, color: '#d32f2f' },
  { key: 'overdue', label: 'Overdue', icon: <WarningAmber />, color: '#c62828' },
  { key: 'highPriority', label: 'High Priority', icon: <PriorityHigh />, color: '#e65100' },
  { key: 'lowPriority', label: 'Low Priority', icon: <LowPriority />, color: '#558b2f' },
  { key: 'teamMembers', label: 'Team Members', icon: <Groups />, color: '#6a1b9a', hideForUser: true },
  { key: 'totalProjects', label: 'Total Projects', icon: <FolderSpecial />, color: '#00838f', hideForUser: true },
];

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const [projectId, setProjectId] = useState('');
  const isUser = hasRole(ROLES.USER);
  const isSuperAdmin = hasRole(ROLES.SUPER_ADMIN);
  const isProjectAdmin = hasRole(ROLES.PROJECT_ADMIN);

  const { data: projects } = useQuery({
    queryKey: ['projects-select'],
    queryFn: async () => (await projectApi.list({ limit: 100 })).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', projectId],
    queryFn: async () =>
      (await dashboardApi.get(projectId ? { project_id: projectId } : {})).data.data,
  });

  if (isLoading) return <DashboardSkeleton />;

  const cards = data?.cards || {};
  const charts = data?.charts || {};
  const visibleCards = cardMeta.filter((c) => !(isUser && c.hideForUser));

  const subtitle = isSuperAdmin
    ? 'All projects — select a project for detailed stats'
    : isProjectAdmin
      ? 'Your assigned projects — manage all project tasks'
      : 'Your assigned tasks only — update progress and status';

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="h4" fontWeight={700}>
            {isUser ? 'My Dashboard' : 'Dashboard'}
          </Typography>
          <Typography color="text.secondary">
            Welcome, {user?.first_name}. {subtitle}
          </Typography>
        </Box>
        <FormControl size="small" sx={{ minWidth: 220 }}>
          <InputLabel>Filter by Project</InputLabel>
          <Select
            label="Filter by Project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <MenuItem value="">{isUser ? 'All my tasks' : 'All Projects'}</MenuItem>
            {(projects || []).map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <Grid container spacing={2} mb={3}>
        {visibleCards.map((c) => (
          <Grid item xs={12} sm={6} md={4} lg={2.4} key={c.key} sx={{ flexBasis: { lg: '20%' }, maxWidth: { lg: '20%' } }}>
            <Card
              sx={{
                height: '100%',
                borderLeft: `4px solid ${c.color}`,
                transition: 'transform 0.2s',
                '&:hover': { transform: 'translateY(-2px)' },
              }}
            >
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 2 }}>
                <Box sx={{ color: c.color, display: 'flex' }}>{c.icon}</Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    {c.label}
                  </Typography>
                  <Typography variant="h5" fontWeight={700}>
                    {cards[c.key] ?? 0}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          <Card sx={{ height: 320 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Status Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={charts.statusPie || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {(charts.statusPie || []).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card sx={{ height: 320 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Priority Breakdown
              </Typography>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={charts.priorityChart || []}>
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#1565c0" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
        {!isUser && (
          <Grid item xs={12} md={4}>
            <Card sx={{ height: 320 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  User Performance
                </Typography>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={charts.userPerformance || []} layout="vertical">
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total" fill="#90caf9" name="Total" />
                    <Bar dataKey="completed" fill="#2e7d32" name="Done" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </Grid>
        )}
        <Grid item xs={12} md={6}>
          <Card sx={{ height: 320 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Monthly Progress
              </Typography>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={charts.monthlyProgress || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="created" stroke="#1565c0" strokeWidth={2} />
                  <Line type="monotone" dataKey="completed" stroke="#2e7d32" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: 320 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Task Completion Trend (30d)
              </Typography>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={charts.completionTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#00838f" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
