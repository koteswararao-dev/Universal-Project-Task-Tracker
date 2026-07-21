import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemText,
  Chip,
} from '@mui/material';
import { notificationApi } from '../../api';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';

export default function NotificationsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await notificationApi.list({ limit: 50 })).data.data,
  });

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  const markOne = useMutation({
    mutationFn: (id) => notificationApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" mb={3}>
        <Typography variant="h4" fontWeight={700}>Notifications</Typography>
        <Button onClick={() => markAll.mutate()}>Mark all read</Button>
      </Box>
      <Card>
        <CardContent>
          {isLoading ? <TableSkeleton /> : (
            <List>
              {(data || []).map((n) => (
                <ListItem
                  key={n.id}
                  divider
                  secondaryAction={
                    !n.is_read && (
                      <Button size="small" onClick={() => markOne.mutate(n.id)}>
                        Mark read
                      </Button>
                    )
                  }
                >
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1}>
                        {n.title}
                        {!n.is_read && <Chip size="small" color="primary" label="New" />}
                      </Box>
                    }
                    secondary={`${n.message} · ${new Date(n.created_at).toLocaleString()}`}
                  />
                </ListItem>
              ))}
              {!data?.length && (
                <Typography color="text.secondary">No notifications</Typography>
              )}
            </List>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
