import { useState } from 'react';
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
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Tooltip,
} from '@mui/material';
import { Add, LockReset } from '@mui/icons-material';
import { userApi } from '../../api';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { useToast } from '../../contexts/ToastContext';

export default function UsersPage() {
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [resetId, setResetId] = useState(null);
  const { register, handleSubmit, reset } = useForm({
    defaultValues: { role_id: 3, password: 'Welcome@123' },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['users', page],
    queryFn: async () => (await userApi.list({ page: page + 1, limit: 10 })).data,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await userApi.roles()).data.data,
  });

  const createMut = useMutation({
    mutationFn: (payload) => userApi.create(payload),
    onSuccess: () => {
      showToast('User created', 'success');
      qc.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
      reset();
    },
    onError: (e) => showToast(e.response?.data?.message || 'Failed', 'error'),
  });

  const resetMut = useMutation({
    mutationFn: ({ id, password }) => userApi.resetPassword(id, password),
    onSuccess: () => {
      showToast('Password reset', 'success');
      setResetId(null);
    },
  });

  const users = data?.data || [];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Users</Typography>
          <Typography color="text.secondary">Manage accounts, roles, and password resets</Typography>
        </Box>
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>
          Add User
        </Button>
      </Box>

      <Card>
        <CardContent>
          {isLoading ? <TableSkeleton /> : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Last Login</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>{u.first_name} {u.last_name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell><Chip size="small" label={u.role?.name} /></TableCell>
                      <TableCell>
                        <Chip size="small" color={u.is_active ? 'success' : 'default'} label={u.is_active ? 'Active' : 'Inactive'} />
                      </TableCell>
                      <TableCell>{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : '—'}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Reset Password">
                          <IconButton onClick={() => setResetId(u.id)}>
                            <LockReset />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={data?.pagination?.total || 0}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={10}
                rowsPerPageOptions={[10, 25, 50]}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create User</DialogTitle>
        <Box component="form" onSubmit={handleSubmit((v) => createMut.mutate({ ...v, role_id: Number(v.role_id) }))}>
          <DialogContent>
            <TextField fullWidth label="First Name" margin="dense" {...register('first_name', { required: true })} />
            <TextField fullWidth label="Last Name" margin="dense" {...register('last_name', { required: true })} />
            <TextField fullWidth label="Email" type="email" margin="dense" {...register('email', { required: true })} />
            <TextField fullWidth label="Password" margin="dense" {...register('password', { required: true })} />
            <TextField select fullWidth label="Role" margin="dense" defaultValue={3} {...register('role_id')}>
              {(roles || []).map((r) => (
                <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>
              ))}
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained">Create</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={!!resetId} onClose={() => setResetId(null)}>
        <DialogTitle>Reset Password</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="New Password"
            margin="dense"
            id="reset-pw"
            defaultValue="Welcome@123"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetId(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() =>
              resetMut.mutate({
                id: resetId,
                password: document.getElementById('reset-pw').value,
              })
            }
          >
            Reset
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
