import { useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Grid,
  TextField,
  MenuItem,
  Stack,
  Divider,
  List,
  ListItem,
  ListItemText,
  Chip,
} from '@mui/material';
import { ArrowBack, AttachFile, UploadFile } from '@mui/icons-material';
import { taskApi, projectApi, attachmentApi } from '../../api';
import { PriorityChip, StatusChip } from '../../components/common/StatusChips';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { PRIORITIES, ROLES } from '../../constants';

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { hasPermission, hasRole, user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [comment, setComment] = useState('');
  const [progressNote, setProgressNote] = useState('');
  const isUser = hasRole(ROLES.USER);
  const canEditFull = hasPermission('tasks.edit', 'tasks.create') && !isUser;
  const canAssign = hasPermission('tasks.assign', 'tasks.edit', 'tasks.create') && !isUser;
  const canUpdateStatus = hasPermission('tasks.update_status', 'tasks.edit');
  const canComment = hasPermission('comments.create');
  const canUpload = hasPermission('attachments.upload');

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', id],
    queryFn: async () => (await taskApi.get(id)).data.data,
  });

  const { data: project } = useQuery({
    queryKey: ['project', task?.project_id, 'for-assign'],
    queryFn: async () => (await projectApi.get(task.project_id)).data.data,
    enabled: !!task?.project_id && canAssign,
  });

  const teams = project?.teams || [];
  const currentTeamId = task?.team_id || '';
  const selectedTeam = teams.find((t) => String(t.id) === String(currentTeamId));
  const members = selectedTeam
    ? (selectedTeam.members || []).map((m) => m.user).filter(Boolean)
    : (project?.projectUsers || []).map((m) => m.user).filter(Boolean);

  const updateMut = useMutation({
    mutationFn: (payload) => taskApi.update(id, payload),
    onSuccess: () => {
      showToast('Task updated', 'success');
      qc.invalidateQueries({ queryKey: ['task', id] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (e) => showToast(e.response?.data?.message || 'Update failed', 'error'),
  });

  const commentMut = useMutation({
    mutationFn: (body) => taskApi.comment(id, { body }),
    onSuccess: () => {
      setComment('');
      qc.invalidateQueries({ queryKey: ['task', id] });
      showToast('Comment added', 'success');
    },
  });

  const uploadMut = useMutation({
    mutationFn: async (file) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('task_id', id);
      if (task?.project_id) fd.append('project_id', task.project_id);
      return attachmentApi.upload(fd);
    },
    onSuccess: () => {
      showToast('Attachment uploaded', 'success');
      qc.invalidateQueries({ queryKey: ['task', id] });
    },
    onError: (e) => showToast(e.response?.data?.message || 'Upload failed', 'error'),
  });

  if (isLoading) return <TableSkeleton rows={10} />;
  if (!task) return <Typography>Task not found</Typography>;

  const statuses = task.project?.statuses || project?.statuses || [];
  const backPath = isUser ? '/my-tasks' : '/tasks';

  return (
    <Box>
      <Button startIcon={<ArrowBack />} onClick={() => navigate(backPath)} sx={{ mb: 2 }}>
        Back to Tasks
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="caption" fontFamily='"JetBrains Mono", monospace' color="primary">
            {task.task_key}
          </Typography>
          <Typography variant="h4" fontWeight={700}>{task.title}</Typography>
          <Stack direction="row" spacing={1} mt={1}>
            <PriorityChip priority={task.priority} />
            <StatusChip status={task.status} />
            {task.sprint && <Chip size="small" label={`Sprint: ${task.sprint}`} />}
          </Stack>
        </Box>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} md={8}>
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Description / Work notes</Typography>
              {isUser || canEditFull ? (
                <Stack spacing={1}>
                  <TextField
                    fullWidth
                    multiline
                    rows={4}
                    defaultValue={task.description || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (task.description || '')) {
                        updateMut.mutate({ description: e.target.value });
                      }
                    }}
                    helperText={isUser ? 'You can update progress notes on your task' : ''}
                  />
                </Stack>
              ) : (
                <Typography whiteSpace="pre-wrap">{task.description || 'No description'}</Typography>
              )}
            </CardContent>
          </Card>

          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Comments</Typography>
              {canComment && (
                <Stack direction="row" spacing={1} mb={2}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Add a comment or work update…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <Button
                    variant="contained"
                    disabled={!comment.trim()}
                    onClick={() => commentMut.mutate(comment)}
                  >
                    Post
                  </Button>
                </Stack>
              )}
              <List>
                {(task.comments || []).map((c) => (
                  <ListItem key={c.id} alignItems="flex-start" divider>
                    <ListItemText
                      primary={`${c.author?.first_name} ${c.author?.last_name}`}
                      secondary={
                        <>
                          <Typography component="span" variant="body2" display="block">
                            {c.body}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(c.created_at).toLocaleString()}
                          </Typography>
                        </>
                      }
                    />
                  </ListItem>
                ))}
                {!task.comments?.length && (
                  <Typography color="text.secondary">No comments yet</Typography>
                )}
              </List>
            </CardContent>
          </Card>

          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="h6">Attachments</Typography>
                {canUpload && (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadMut.mutate(file);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      size="small"
                      startIcon={<UploadFile />}
                      onClick={() => fileRef.current?.click()}
                      disabled={uploadMut.isPending}
                    >
                      Upload
                    </Button>
                  </>
                )}
              </Box>
              <List dense>
                {(task.attachments || []).map((a) => (
                  <ListItem key={a.id}>
                    <AttachFile fontSize="small" sx={{ mr: 1 }} />
                    <ListItemText
                      primary={a.original_name}
                      secondary={`${a.uploader?.first_name || ''} · ${new Date(a.created_at).toLocaleString()}`}
                    />
                  </ListItem>
                ))}
                {!task.attachments?.length && (
                  <Typography color="text.secondary" variant="body2">No attachments</Typography>
                )}
              </List>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Activity Timeline</Typography>
              <List dense>
                {(task.history || []).map((h) => (
                  <ListItem key={h.id} alignItems="flex-start" divider>
                    <ListItemText
                      primary={`${h.user?.first_name || 'System'} · ${h.action}${h.field_name ? ` (${h.field_name})` : ''}`}
                      secondary={
                        h.field_name
                          ? `${h.old_value || '—'} → ${h.new_value || '—'}`
                          : h.new_value
                      }
                    />
                    <Typography variant="caption" whiteSpace="nowrap">
                      {new Date(h.created_at).toLocaleString()}
                    </Typography>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Details</Typography>
              <TextField
                select
                fullWidth
                label="Status"
                margin="dense"
                value={task.status_id}
                disabled={!canUpdateStatus}
                onChange={(e) => {
                  const payload = { status_id: Number(e.target.value) };
                  if (progressNote.trim()) {
                    payload.comment = progressNote.trim();
                    setProgressNote('');
                  }
                  updateMut.mutate(payload);
                }}
              >
                {(statuses.length ? statuses : task.status ? [task.status] : []).map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </TextField>
              {canUpdateStatus && (
                <TextField
                  fullWidth
                  size="small"
                  margin="dense"
                  label="Status note (optional)"
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  helperText="Saved to activity when you change status"
                />
              )}
              <TextField
                select
                fullWidth
                label="Priority"
                margin="dense"
                value={task.priority}
                disabled={!canEditFull}
                onChange={(e) => updateMut.mutate({ priority: e.target.value })}
              >
                {PRIORITIES.map((p) => (
                  <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                type="number"
                label="Actual hours"
                margin="dense"
                defaultValue={task.actual_hours || ''}
                disabled={!canUpdateStatus && !canEditFull}
                onBlur={(e) => {
                  const v = e.target.value === '' ? null : Number(e.target.value);
                  if (v !== task.actual_hours) updateMut.mutate({ actual_hours: v });
                }}
              />
              {canAssign && (
                <>
                  <TextField
                    select
                    fullWidth
                    label="Team"
                    margin="dense"
                    value={task.team_id || ''}
                    onChange={(e) =>
                      updateMut.mutate({
                        team_id: e.target.value ? Number(e.target.value) : null,
                        assigned_to: null,
                      })
                    }
                  >
                    <MenuItem value="">No team</MenuItem>
                    {teams.map((t) => (
                      <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    select
                    fullWidth
                    label="Assign To"
                    margin="dense"
                    value={task.assigned_to || ''}
                    onChange={(e) =>
                      updateMut.mutate({
                        assigned_to: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  >
                    <MenuItem value="">Unassigned</MenuItem>
                    {members.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.first_name} {u.last_name}
                      </MenuItem>
                    ))}
                  </TextField>
                </>
              )}
              {!canAssign && (
                <Typography variant="body2" mt={1}>
                  Assignee:{' '}
                  {task.assignee
                    ? `${task.assignee.first_name} ${task.assignee.last_name}`
                    : '—'}
                </Typography>
              )}
              <Divider sx={{ my: 2 }} />
              <Typography variant="body2">Project: {task.project?.name}</Typography>
              <Typography variant="body2">
                Team: {task.team?.name || selectedTeam?.name || '—'}
              </Typography>
              <Typography variant="body2">Module: {task.module || '—'}</Typography>
              <Typography variant="body2">Due: {task.due_date || '—'}</Typography>
              {user && (
                <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                  Viewing as {(user.role?.slug || user.role || 'user').replace(/_/g, ' ')}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
