import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  CircularProgress,
  TextField,
  MenuItem,
  Stack,
} from '@mui/material';
import { taskApi, projectApi } from '../../api';
import { PriorityChip } from '../../components/common/StatusChips';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES, WORKFLOW_STATUSES } from '../../constants';

const COLUMNS = WORKFLOW_STATUSES.map((s) => ({
  id: s.slug,
  title: s.label,
  match: s.slug === 'review' ? ['review', 'code_review'] : [s.slug],
}));

export default function BoardPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { hasRole } = useAuth();
  const isUser = hasRole(ROLES.USER);
  const [projectId, setProjectId] = useState(params.get('project_id') || '');

  const { data: projects } = useQuery({
    queryKey: ['projects-select'],
    queryFn: async () => (await projectApi.list({ limit: 100 })).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['tasks-board', projectId, isUser],
    queryFn: async () => {
      const q = { limit: 200 };
      if (projectId) q.project_id = projectId;
      return (await taskApi.list(q)).data.data;
    },
  });

  const columns = useMemo(() => {
    const tasks = data || [];
    return COLUMNS.map((col) => ({
      ...col,
      tasks: tasks.filter((t) => col.match.includes(t.status?.slug)),
    }));
  }, [data]);

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Kanban Board
          </Typography>
          <Typography color="text.secondary">
            {isUser
              ? 'Your assigned tasks by workflow status'
              : 'Project tasks by workflow status'}
          </Typography>
        </Box>
        <TextField
          select
          size="small"
          label="Project"
          value={projectId}
          onChange={(e) => {
            const v = e.target.value;
            setProjectId(v);
            setParams(v ? { project_id: v } : {});
          }}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All accessible</MenuItem>
          {(projects || []).map((p) => (
            <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
          ))}
        </TextField>
      </Box>

      {isLoading ? (
        <Box display="flex" justifyContent="center" py={8}>
          <CircularProgress />
        </Box>
      ) : (
        <Box display="flex" gap={2} overflow="auto" pb={2}>
          {columns.map((col) => (
            <Box key={col.id} minWidth={240} flex={1}>
              <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
                <Typography fontWeight={700}>{col.title}</Typography>
                <Chip label={col.tasks.length} size="small" />
              </Stack>
              <Box display="flex" flexDirection="column" gap={1.5}>
                {col.tasks.map((task) => (
                  <Card
                    key={task.id}
                    sx={{ cursor: 'pointer', '&:hover': { boxShadow: 3 } }}
                    onClick={() => navigate(`/tasks/${task.id}`)}
                  >
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                      <Typography variant="caption" color="primary" fontWeight={700}>
                        {task.task_key}
                      </Typography>
                      <Typography variant="body2" fontWeight={600} my={0.5}>
                        {task.title}
                      </Typography>
                      {task.module && (
                        <Chip label={task.module} size="small" variant="outlined" sx={{ mb: 1 }} />
                      )}
                      <Box display="flex" justifyContent="space-between" alignItems="center">
                        <PriorityChip priority={task.priority} />
                        <Typography variant="caption" color="text.secondary">
                          {task.assignee
                            ? `${task.assignee.first_name} ${task.assignee.last_name}`
                            : task.due_date || '—'}
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
