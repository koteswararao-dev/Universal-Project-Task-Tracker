import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  CircularProgress,
} from '@mui/material';
import { auditApi, notificationApi } from '../../api';
import { useAuth } from '../../contexts/AuthContext';

export default function ActivityPage() {
  const { hasPermission } = useAuth();
  const canAudit = hasPermission('audit.view');

  const { data: logs, isLoading: loadingLogs } = useQuery({
    queryKey: ['activity-audit'],
    queryFn: async () => (await auditApi.list({ limit: 30 })).data.data,
    enabled: canAudit,
  });

  const { data: notifications, isLoading: loadingNotes } = useQuery({
    queryKey: ['activity-notifications'],
    queryFn: async () => (await notificationApi.list({ limit: 30 })).data.data,
    enabled: !canAudit,
  });

  const isLoading = canAudit ? loadingLogs : loadingNotes;
  const items = canAudit
    ? (logs || []).map((l) => ({
        id: l.id,
        title: l.user
          ? `${l.user.first_name || ''} ${l.user.last_name || ''}`.trim() || l.user.email
          : 'System',
        body: `${l.action}${l.entity_type ? ` on ${l.entity_type}` : ''}${l.entity_id ? ` #${l.entity_id}` : ''}`,
        time: l.created_at ? new Date(l.created_at).toLocaleString() : '',
        initial: (l.user?.first_name || l.action || 'A')[0],
      }))
    : (notifications || []).map((n) => ({
        id: n.id,
        title: n.title,
        body: n.message,
        time: n.created_at ? new Date(n.created_at).toLocaleString() : '',
        initial: (n.title || 'N')[0],
      }));

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Activity
      </Typography>
      <Typography color="text.secondary" mb={3}>
        {canAudit ? 'Recent audit trail across the system' : 'Your recent notifications'}
      </Typography>

      <Card>
        <CardContent>
          <List>
            {items.map((a) => (
              <ListItem key={a.id} divider alignItems="flex-start">
                <ListItemAvatar>
                  <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36, fontSize: 14 }}>
                    {a.initial}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={
                    <>
                      <strong>{a.title}</strong> {canAudit ? a.body : ''}
                    </>
                  }
                  secondary={
                    canAudit ? a.time : (
                      <>
                        {a.body}
                        <br />
                        {a.time}
                      </>
                    )
                  }
                />
              </ListItem>
            ))}
            {!items.length && (
              <Typography color="text.secondary" py={2}>
                No recent activity
              </Typography>
            )}
          </List>
        </CardContent>
      </Card>
    </Box>
  );
}
