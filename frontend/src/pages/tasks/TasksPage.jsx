import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  MenuItem,
  Stack,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  Toolbar,
  Tooltip,
} from '@mui/material';
import { Add, Delete, Edit, ContentCopy, Search } from '@mui/icons-material';
import { taskApi, projectApi } from '../../api';
import { PriorityChip, StatusChip } from '../../components/common/StatusChips';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { PRIORITIES, ROLES } from '../../constants';

export default function TasksPage({ mine = false }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, hasPermission, hasRole } = useAuth();
  const qc = useQueryClient();
  const isUser = hasRole(ROLES.USER);
  const forceMine = mine || isUser;

  useEffect(() => {
    if (isUser && !mine) navigate('/my-tasks', { replace: true });
  }, [isUser, mine, navigate]);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selected, setSelected] = useState([]);
  const [open, setOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState(null);
  const canCreate = hasPermission('tasks.create') && !isUser;
  const canDelete = hasPermission('tasks.delete', 'tasks.bulk') && !isUser;
  const [filters, setFilters] = useState({
    project_id: params.get('project_id') || '',
    team_id: params.get('team_id') || '',
    status_id: '',
    priority: '',
    sprint: '',
    module: '',
    due_from: '',
    due_to: '',
    keyword: '',
    assigned_to: forceMine && user?.id ? String(user.id) : '',
  });

  const { register, handleSubmit, reset, watch, setValue } = useForm({
    defaultValues: {
      priority: 'medium',
      project_id: filters.project_id,
      team_id: filters.team_id || '',
      assigned_to: '',
    },
  });

  useEffect(() => {
    setFilters((f) => ({
      ...f,
      project_id: params.get('project_id') || f.project_id,
      team_id: params.get('team_id') || f.team_id,
      assigned_to: forceMine && user?.id ? String(user.id) : f.assigned_to || '',
    }));
  }, [params, forceMine, user?.id]);

  const { data: projects } = useQuery({
    queryKey: ['projects-all'],
    queryFn: async () => (await projectApi.list({ limit: 100 })).data.data,
  });

  const selectedProjectId = watch('project_id') || filters.project_id;
  const selectedTeamId = watch('team_id');

  const filterProjectId = filters.project_id || selectedProjectId;

  const { data: projectDetail } = useQuery({
    queryKey: ['project', selectedProjectId, 'members'],
    queryFn: async () => (await projectApi.get(selectedProjectId)).data.data,
    enabled: !!selectedProjectId && open,
  });

  const { data: filterProject } = useQuery({
    queryKey: ['project', filterProjectId, 'filter-teams'],
    queryFn: async () => (await projectApi.get(filterProjectId)).data.data,
    enabled: !!filters.project_id,
  });

  const teams = projectDetail?.teams || [];
  const filterTeams = filterProject?.teams || [];
  const selectedTeam = teams.find((t) => String(t.id) === String(selectedTeamId));
  const projectMembers = selectedTeam
    ? (selectedTeam.members || []).map((m) => m.user).filter(Boolean)
    : (projectDetail?.projectUsers || []).map((m) => m.user).filter(Boolean);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', page, rowsPerPage, filters],
    queryFn: async () =>
      (
        await taskApi.list({
          page: page + 1,
          limit: rowsPerPage,
          ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
        })
      ).data,
  });

  const createMut = useMutation({
    mutationFn: (payload) => {
      const body = {
        project_id: Number(payload.project_id),
        title: payload.title,
        description: payload.description || undefined,
        priority: payload.priority || 'medium',
        module: payload.module || undefined,
        sprint: payload.sprint || undefined,
        due_date: payload.due_date || undefined,
      };
      if (payload.team_id) body.team_id = Number(payload.team_id);
      if (payload.assigned_to) body.assigned_to = Number(payload.assigned_to);
      return taskApi.create(body);
    },
    onSuccess: () => {
      showToast('Task created', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setOpen(false);
      reset({
        priority: 'medium',
        project_id: filters.project_id,
        team_id: filters.team_id || '',
        assigned_to: '',
      });
    },
    onError: (e) => showToast(e.response?.data?.message || 'Failed', 'error'),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: (ids) => taskApi.bulkDelete(ids),
    onSuccess: () => {
      showToast('Tasks deleted', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setSelected([]);
      setDeleteIds(null);
    },
  });

  const cloneMut = useMutation({
    mutationFn: (id) => taskApi.clone(id),
    onSuccess: () => {
      showToast('Task cloned', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const tasks = data?.data || [];
  const total = data?.pagination?.total || 0;

  const toggleSelect = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="h4" fontWeight={700}>
            {forceMine ? 'My Tasks' : 'Project Tasks'}
          </Typography>
          <Typography color="text.secondary">
            {forceMine
              ? 'Tasks assigned to you — update progress and status'
              : 'All tasks in your projects — create, assign, and manage'}
          </Typography>
        </Box>
        {canCreate && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>
            New Task
          </Button>
        )}
      </Box>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              select
              label="Project"
              size="small"
              value={filters.project_id}
              onChange={(e) => {
                const project_id = e.target.value;
                setFilters((f) => ({ ...f, project_id, team_id: '' }));
                const next = {};
                if (project_id) next.project_id = project_id;
                setParams(next);
                setPage(0);
              }}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">All</MenuItem>
              {(projects || []).map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Team"
              size="small"
              value={filters.team_id}
              disabled={!filters.project_id}
              onChange={(e) => {
                const team_id = e.target.value;
                setFilters((f) => ({ ...f, team_id }));
                const next = { project_id: filters.project_id };
                if (team_id) next.team_id = team_id;
                setParams(next);
                setPage(0);
              }}
              sx={{ minWidth: 160 }}
              helperText={!filters.project_id ? 'Select a project first' : ' '}
            >
              <MenuItem value="">All teams</MenuItem>
              {(filterTeams || []).map((t) => (
                <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Priority"
              size="small"
              value={filters.priority}
              onChange={(e) => {
                setFilters((f) => ({ ...f, priority: e.target.value }));
                setPage(0);
              }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All</MenuItem>
              {PRIORITIES.map((p) => (
                <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>
              ))}
            </TextField>
            {!forceMine && (
              <TextField
                select
                label="Assignee"
                size="small"
                value={filters.assigned_to}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, assigned_to: e.target.value }));
                  setPage(0);
                }}
                sx={{ minWidth: 160 }}
                disabled={!filters.project_id}
              >
                <MenuItem value="">All</MenuItem>
                {(filterProject?.projectUsers || []).map((m) =>
                  m.user ? (
                    <MenuItem key={m.user.id} value={m.user.id}>
                      {m.user.first_name} {m.user.last_name}
                    </MenuItem>
                  ) : null
                )}
              </TextField>
            )}
            <TextField
              select
              label="Status"
              size="small"
              value={filters.status_id}
              onChange={(e) => {
                setFilters((f) => ({ ...f, status_id: e.target.value }));
                setPage(0);
              }}
              sx={{ minWidth: 140 }}
              disabled={!filters.project_id}
            >
              <MenuItem value="">All</MenuItem>
              {(filterProject?.statuses || []).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Sprint"
              value={filters.sprint}
              onChange={(e) => setFilters((f) => ({ ...f, sprint: e.target.value }))}
              sx={{ minWidth: 120 }}
            />
            <TextField
              size="small"
              label="Module"
              value={filters.module}
              onChange={(e) => setFilters((f) => ({ ...f, module: e.target.value }))}
              sx={{ minWidth: 120 }}
            />
            <TextField
              size="small"
              label="Due from"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filters.due_from}
              onChange={(e) => setFilters((f) => ({ ...f, due_from: e.target.value }))}
              sx={{ minWidth: 150 }}
            />
            <TextField
              size="small"
              label="Due to"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filters.due_to}
              onChange={(e) => setFilters((f) => ({ ...f, due_to: e.target.value }))}
              sx={{ minWidth: 150 }}
            />
            <TextField
              size="small"
              label="Keyword"
              value={filters.keyword}
              onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && setPage(0)}
              InputProps={{ endAdornment: <Search fontSize="small" color="action" /> }}
              sx={{ flex: 1 }}
            />
          </Stack>
        </CardContent>
      </Card>

      {selected.length > 0 && canDelete && (
        <Toolbar sx={{ bgcolor: 'action.selected', borderRadius: 2, mb: 1 }}>
          <Typography sx={{ flex: 1 }}>{selected.length} selected</Typography>
          <Button color="error" onClick={() => setDeleteIds(selected)}>Bulk Delete</Button>
        </Toolbar>
      )}

      <Card>
        <CardContent>
          {isLoading ? (
            <TableSkeleton />
          ) : (
            <>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox" />
                    <TableCell>Key</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell>Project</TableCell>
                    <TableCell>Team</TableCell>
                    <TableCell>Priority</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Assignee</TableCell>
                    <TableCell>Due</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tasks.map((t) => (
                    <TableRow key={t.id} hover selected={selected.includes(t.id)}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selected.includes(t.id)}
                          onChange={() => toggleSelect(t.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          fontFamily='"JetBrains Mono", monospace'
                          color="primary"
                          sx={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/tasks/${t.id}`)}
                        >
                          {t.task_key}
                        </Typography>
                      </TableCell>
                      <TableCell>{t.title}</TableCell>
                      <TableCell>{t.project?.name}</TableCell>
                      <TableCell>{t.team?.name || '—'}</TableCell>
                      <TableCell><PriorityChip priority={t.priority} /></TableCell>
                      <TableCell><StatusChip status={t.status} /></TableCell>
                      <TableCell>
                        {t.assignee
                          ? `${t.assignee.first_name} ${t.assignee.last_name}`
                          : '—'}
                      </TableCell>
                      <TableCell>{t.due_date || '—'}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Open">
                          <IconButton size="small" onClick={() => navigate(`/tasks/${t.id}`)}>
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {canCreate && (
                          <Tooltip title="Clone">
                            <IconButton size="small" onClick={() => cloneMut.mutate(t.id)}>
                              <ContentCopy fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canDelete && (
                          <Tooltip title="Delete">
                            <IconButton size="small" color="error" onClick={() => setDeleteIds([t.id])}>
                              <Delete fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!tasks.length && (
                    <TableRow>
                      <TableCell colSpan={9} align="center">No tasks found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={rowsPerPage}
                rowsPerPageOptions={[10, 25, 50, 100]}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(parseInt(e.target.value, 10));
                  setPage(0);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create & Assign Task</DialogTitle>
        <Box
          component="form"
          onSubmit={handleSubmit((v) => createMut.mutate(v))}
        >
          <DialogContent>
            <TextField
              select
              fullWidth
              label="Project"
              margin="dense"
              value={watch('project_id') || ''}
              {...register('project_id', { required: true })}
              onChange={(e) => {
                setValue('project_id', e.target.value);
                setValue('team_id', '');
                setValue('assigned_to', '');
              }}
            >
              {(projects || []).map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              label="Team"
              margin="dense"
              value={watch('team_id') || ''}
              {...register('team_id')}
              onChange={(e) => {
                setValue('team_id', e.target.value);
                setValue('assigned_to', '');
              }}
              helperText="Pick a team to assign to that team's users"
            >
              <MenuItem value="">Any / no team</MenuItem>
              {teams.map((t) => (
                <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
              ))}
            </TextField>
            <TextField fullWidth label="Title" margin="dense" {...register('title', { required: true })} />
            <TextField fullWidth label="Description" margin="dense" multiline rows={3} {...register('description')} />
            <Stack direction="row" spacing={2}>
              <TextField select fullWidth label="Priority" margin="dense" defaultValue="medium" {...register('priority')}>
                {PRIORITIES.map((p) => (
                  <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>
                ))}
              </TextField>
              <TextField fullWidth label="Due Date" type="date" margin="dense" InputLabelProps={{ shrink: true }} {...register('due_date')} />
            </Stack>
            <TextField
              select
              fullWidth
              label="Assign To (User)"
              margin="dense"
              {...register('assigned_to')}
              helperText={
                selectedTeamId
                  ? 'Users from the selected team'
                  : 'Select a team for a filtered list, or assign from project members'
              }
            >
              <MenuItem value="">Unassigned</MenuItem>
              {projectMembers.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.first_name} {u.last_name} ({u.email})
                </MenuItem>
              ))}
            </TextField>
            <Stack direction="row" spacing={2}>
              <TextField fullWidth label="Module" margin="dense" {...register('module')} />
              <TextField fullWidth label="Sprint" margin="dense" {...register('sprint')} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMut.isPending}>
              Create Task
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={!!deleteIds}
        title="Delete Tasks"
        message={`Delete ${deleteIds?.length || 0} task(s)?`}
        onCancel={() => setDeleteIds(null)}
        onConfirm={() => bulkDeleteMut.mutate(deleteIds)}
      />
    </Box>
  );
}
