import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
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
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Stack,
  Tooltip,
  Alert,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  Checkbox,
  ListItemText,
} from '@mui/material';
import { Add, Visibility, ToggleOn, ToggleOff, Delete } from '@mui/icons-material';
import { projectApi, userApi } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { ROLES } from '../../constants';

export default function ProjectsPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const isSuperAdmin = hasRole(ROLES.SUPER_ADMIN);
  const canCreateProject = isSuperAdmin || hasRole(ROLES.PROJECT_ADMIN);
  const { register, handleSubmit, reset, control, watch } = useForm({
    defaultValues: {
      status: 'active',
      color_theme: '#4F46E5',
      project_admin_id: '',
      member_ids: [],
    },
  });

  const selectedAdmin = watch('project_admin_id');

  const { data, isLoading } = useQuery({
    queryKey: ['projects', page, rowsPerPage],
    queryFn: async () =>
      (await projectApi.list({ page: page + 1, limit: rowsPerPage })).data,
  });

  const { data: users } = useQuery({
    queryKey: ['users-for-project-setup'],
    queryFn: async () => (await userApi.list({ limit: 200 })).data.data,
    enabled: canCreateProject && open,
  });

  const admins = (users || []).filter(
    (u) => u.role?.slug === 'project_admin' || u.role?.slug === 'super_admin'
  );
  const members = (users || []).filter((u) => u.role?.slug === 'user' || u.role?.slug === 'project_admin');

  const createMut = useMutation({
    mutationFn: (payload) => {
      const cleaned = {
        name: payload.name,
        description: payload.description || undefined,
        client_name: payload.client_name || undefined,
        start_date: payload.start_date || undefined,
        end_date: payload.end_date || undefined,
        status: payload.status || 'active',
        color_theme: payload.color_theme || '#4F46E5',
      };
      if (payload.project_admin_id) {
        cleaned.project_admin_id = Number(payload.project_admin_id);
      }
      if (Array.isArray(payload.member_ids) && payload.member_ids.length) {
        cleaned.member_ids = payload.member_ids.map(Number);
      }
      return projectApi.create(cleaned);
    },
    onSuccess: (res) => {
      showToast('Project created with team', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
      setOpen(false);
      reset();
      const id = res?.data?.data?.id;
      if (id) navigate(`/projects/${id}`);
    },
    onError: (e) => {
      const errors = e.response?.data?.errors;
      const detail = Array.isArray(errors)
        ? errors.map((x) => x.message || x.msg).join(', ')
        : e.response?.data?.message;
      showToast(detail || 'Failed to create project', 'error');
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }) =>
      active ? projectApi.deactivate(id) : projectApi.activate(id),
    onSuccess: () => {
      showToast('Project status updated', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => projectApi.remove(id),
    onSuccess: () => {
      showToast('Project deleted', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
      setDeleteId(null);
    },
  });

  const projects = data?.data || [];
  const total = data?.pagination?.total || 0;

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Projects</Typography>
          <Typography color="text.secondary">
            Create a project, then create different teams (Frontend, Backend, QA…) and assign users to those teams.
          </Typography>
        </Box>
        {canCreateProject && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>
            Create Project
          </Button>
        )}
      </Box>

      <Card>
        <CardContent>
          {isLoading ? (
            <TableSkeleton />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Client</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Tasks</TableCell>
                    <TableCell>Members</TableCell>
                    <TableCell>Dates</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {projects.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              bgcolor: p.color_theme,
                            }}
                          />
                          <Typography fontWeight={600}>{p.name}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>{p.client_name || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={p.status}
                          color={p.is_active ? 'success' : 'default'}
                        />
                      </TableCell>
                      <TableCell>{p.taskCount ?? 0}</TableCell>
                      <TableCell>{p.memberCount ?? 0}</TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {p.start_date || '—'} → {p.end_date || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Open">
                          <IconButton onClick={() => navigate(`/projects/${p.id}`)}>
                            <Visibility />
                          </IconButton>
                        </Tooltip>
                        {isSuperAdmin && (
                          <>
                            <Tooltip title={p.is_active ? 'Deactivate' : 'Activate'}>
                              <IconButton
                                onClick={() =>
                                  toggleMut.mutate({ id: p.id, active: p.is_active })
                                }
                              >
                                {p.is_active ? <ToggleOn color="success" /> : <ToggleOff />}
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton color="error" onClick={() => setDeleteId(p.id)}>
                                <Delete />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!projects.length && (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        No projects yet. Create one and assign a Project Admin + team members.
                      </TableCell>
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
        <DialogTitle>Create Project</DialogTitle>
        <Box component="form" onSubmit={handleSubmit((v) => createMut.mutate(v))}>
          <DialogContent>
            <Alert severity="info" sx={{ mb: 2 }}>
              After creating the project, open it and create <strong>teams</strong> (Frontend, Backend, QA…),
              then add users to each team and assign tasks.
            </Alert>
            <TextField fullWidth label="Project Name" margin="dense" {...register('name', { required: true })} />
            <TextField fullWidth label="Description" margin="dense" multiline rows={2} {...register('description')} />
            <TextField fullWidth label="Client Name" margin="dense" {...register('client_name')} />
            <Stack direction="row" spacing={2} mt={1}>
              <TextField fullWidth label="Start Date" type="date" InputLabelProps={{ shrink: true }} {...register('start_date')} />
              <TextField fullWidth label="End Date" type="date" InputLabelProps={{ shrink: true }} {...register('end_date')} />
            </Stack>
            <Stack direction="row" spacing={2} mt={1}>
              <TextField select fullWidth label="Status" defaultValue="active" {...register('status')}>
                {['draft', 'active', 'on_hold', 'completed'].map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </TextField>
              <TextField fullWidth label="Color Theme" type="color" InputLabelProps={{ shrink: true }} {...register('color_theme')} />
            </Stack>

            {isSuperAdmin && (
              <TextField
                select
                fullWidth
                label="Project Admin"
                margin="dense"
                {...register('project_admin_id')}
                helperText="Who will manage teams and assign tasks"
              >
                <MenuItem value="">— Select Project Admin —</MenuItem>
                {admins.map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.first_name} {u.last_name} ({u.email})
                  </MenuItem>
                ))}
              </TextField>
            )}
            {!isSuperAdmin && (
              <Alert severity="success" sx={{ mt: 2 }}>
                You will be the Project Admin of this project.
              </Alert>
            )}

            <Controller
              name="member_ids"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth margin="dense">
                  <InputLabel>Initial Members (optional)</InputLabel>
                  <Select
                    multiple
                    value={field.value || []}
                    onChange={field.onChange}
                    input={<OutlinedInput label="Initial Members (optional)" />}
                    renderValue={(selected) =>
                      (users || [])
                        .filter((u) => selected.includes(u.id) || selected.includes(String(u.id)))
                        .map((u) => `${u.first_name} ${u.last_name}`)
                        .join(', ')
                    }
                  >
                    {members
                      .filter((u) => String(u.id) !== String(selectedAdmin))
                      .map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          <Checkbox checked={(field.value || []).map(String).includes(String(u.id))} />
                          <ListItemText
                            primary={`${u.first_name} ${u.last_name}`}
                            secondary={`${u.email} · ${u.role?.name || u.role?.slug}`}
                          />
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMut.isPending}>
              Create Project
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Project"
        message="This will soft-delete the project and its related data. Continue?"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteMut.mutate(deleteId)}
      />
    </Box>
  );
}
