import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Button,
  Grid,
  List,
  ListItem,
  ListItemText,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Stack,
  Alert,
  Avatar,
} from '@mui/material';
import {
  ArrowBack,
  CloudUpload,
  PersonAdd,
  Delete,
  Groups,
  Add,
} from '@mui/icons-material';
import { projectApi, userApi } from '../../api';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROLES } from '../../constants';

const TEAM_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6', '#EC4899'];

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission, hasRole, user } = useAuth();
  const isValidId = /^\d+$/.test(String(id));

  const [teamOpen, setTeamOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [activeTeam, setActiveTeam] = useState(null);
  const [teamForm, setTeamForm] = useState({ name: '', description: '', color: TEAM_COLORS[0] });
  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState('member');

  useEffect(() => {
    if (!isValidId) navigate('/projects', { replace: true });
  }, [isValidId, navigate]);

  const canManage =
    hasRole(ROLES.SUPER_ADMIN) ||
    hasRole(ROLES.PROJECT_ADMIN) ||
    hasPermission('project_users.add', 'tasks.create');

  const { data, isLoading } = useQuery({
    queryKey: ['project', id],
    queryFn: async () => (await projectApi.get(id)).data.data,
    enabled: isValidId,
  });

  const { data: allUsers } = useQuery({
    queryKey: ['users-for-teams'],
    queryFn: async () => (await userApi.list({ limit: 200 })).data.data,
    enabled: canManage && (teamOpen || memberOpen),
  });

  const createTeamMut = useMutation({
    mutationFn: () => projectApi.createTeam(id, teamForm),
    onSuccess: () => {
      showToast('Team created', 'success');
      qc.invalidateQueries({ queryKey: ['project', id] });
      setTeamOpen(false);
      setTeamForm({ name: '', description: '', color: TEAM_COLORS[0] });
    },
    onError: (e) => showToast(e.response?.data?.message || 'Failed', 'error'),
  });

  const addMemberMut = useMutation({
    mutationFn: () =>
      projectApi.addTeamMember(id, activeTeam.id, {
        user_id: Number(memberUserId),
        role_in_team: memberRole,
      }),
    onSuccess: () => {
      showToast('User added to team', 'success');
      qc.invalidateQueries({ queryKey: ['project', id] });
      setMemberOpen(false);
      setMemberUserId('');
      setMemberRole('member');
    },
    onError: (e) => showToast(e.response?.data?.message || 'Failed', 'error'),
  });

  const removeMemberMut = useMutation({
    mutationFn: ({ teamId, userId }) => projectApi.removeTeamMember(id, teamId, userId),
    onSuccess: () => {
      showToast('Removed from team', 'success');
      qc.invalidateQueries({ queryKey: ['project', id] });
    },
  });

  const deleteTeamMut = useMutation({
    mutationFn: (teamId) => projectApi.removeTeam(id, teamId),
    onSuccess: () => {
      showToast('Team deleted', 'success');
      qc.invalidateQueries({ queryKey: ['project', id] });
    },
  });

  if (!isValidId) return null;
  if (isLoading) return <TableSkeleton rows={8} />;
  if (!data) return <Typography>Project not found</Typography>;

  const teams = data.teams || [];
  const projectAdmins = (data.projectUsers || []).filter((m) => m.project_role === 'project_admin');

  return (
    <Box>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/projects')} sx={{ mb: 2 }}>
        Back
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Box display="flex" alignItems="center" gap={1.5}>
            <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: data.color_theme }} />
            <Typography variant="h4" fontWeight={700}>{data.name}</Typography>
            <Chip label={data.status} size="small" />
          </Box>
          <Typography color="text.secondary" mt={1}>{data.description}</Typography>
          <Typography variant="body2" mt={1}>
            Project Admin:{' '}
            {projectAdmins.length
              ? projectAdmins.map((m) => `${m.user?.first_name} ${m.user?.last_name}`).join(', ')
              : '—'}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {canManage && (
            <Button variant="contained" startIcon={<Add />} onClick={() => setTeamOpen(true)}>
              Create Team
            </Button>
          )}
          <Button variant="outlined" startIcon={<CloudUpload />} onClick={() => navigate(`/csv-import?projectId=${id}`)}>
            Import CSV
          </Button>
          <Button variant="contained" color="secondary" onClick={() => navigate(`/tasks?project_id=${id}`)}>
            Tasks
          </Button>
        </Stack>
      </Box>

      <Alert severity="info" sx={{ mb: 2 }}>
        Create different <strong>teams</strong> (Frontend, Backend, QA…). Add users to each team.
        Then assign tasks to team members — Project Admin focuses on tasks & team assignment.
      </Alert>

      <Typography variant="h6" fontWeight={700} mb={2} display="flex" alignItems="center" gap={1}>
        <Groups /> Teams ({teams.length})
      </Typography>

      <Grid container spacing={2} mb={3}>
        {teams.map((team) => (
          <Grid item xs={12} md={6} lg={4} key={team.id}>
            <Card sx={{ borderTop: `4px solid ${team.color || '#4F46E5'}`, height: '100%' }}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography variant="h6" fontWeight={700}>{team.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {team.description || 'No description'}
                    </Typography>
                  </Box>
                  {canManage && (
                    <IconButton size="small" color="error" onClick={() => deleteTeamMut.mutate(team.id)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  )}
                </Box>

                <Box mt={2} mb={1} display="flex" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle2">
                    Members ({team.members?.length || 0})
                  </Typography>
                  {canManage && (
                    <Button
                      size="small"
                      startIcon={<PersonAdd />}
                      onClick={() => {
                        setActiveTeam(team);
                        setMemberOpen(true);
                      }}
                    >
                      Add User
                    </Button>
                  )}
                </Box>

                <List dense>
                  {(team.members || []).map((m) => (
                    <ListItem
                      key={m.id}
                      secondaryAction={
                        canManage ? (
                          <IconButton
                            edge="end"
                            size="small"
                            onClick={() =>
                              removeMemberMut.mutate({
                                teamId: team.id,
                                userId: m.user_id || m.user?.id,
                              })
                            }
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        ) : null
                      }
                    >
                      <Avatar sx={{ width: 28, height: 28, mr: 1, fontSize: 12, bgcolor: team.color }}>
                        {m.user?.first_name?.[0]}
                      </Avatar>
                      <ListItemText
                        primary={`${m.user?.first_name} ${m.user?.last_name}`}
                        secondary={`${m.user?.email} · ${m.role_in_team}`}
                      />
                    </ListItem>
                  ))}
                  {!team.members?.length && (
                    <Typography variant="body2" color="text.secondary" px={2}>
                      No users in this team yet
                    </Typography>
                  )}
                </List>

                <Button
                  fullWidth
                  sx={{ mt: 1 }}
                  variant="outlined"
                  onClick={() => navigate(`/tasks?project_id=${id}&team_id=${team.id}`)}
                >
                  View / Assign Team Tasks
                </Button>
              </CardContent>
            </Card>
          </Grid>
        ))}
        {!teams.length && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography color="text.secondary">
                  No teams yet. Create teams like Frontend, Backend, Design, QA — then add users to each.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Create Team Dialog */}
      <Dialog open={teamOpen} onClose={() => setTeamOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create Team</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Team Name"
              fullWidth
              placeholder="e.g. Frontend, Backend, QA"
              value={teamForm.name}
              onChange={(e) => setTeamForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={2}
              value={teamForm.description}
              onChange={(e) => setTeamForm((f) => ({ ...f, description: e.target.value }))}
            />
            <TextField
              select
              label="Color"
              fullWidth
              value={teamForm.color}
              onChange={(e) => setTeamForm((f) => ({ ...f, color: e.target.value }))}
            >
              {TEAM_COLORS.map((c) => (
                <MenuItem key={c} value={c}>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Box sx={{ width: 16, height: 16, borderRadius: 1, bgcolor: c }} />
                    {c}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTeamOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!teamForm.name.trim() || createTeamMut.isPending}
            onClick={() => createTeamMut.mutate()}
          >
            Create Team
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add member to team */}
      <Dialog open={memberOpen} onClose={() => setMemberOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add User to {activeTeam?.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              select
              fullWidth
              label="User"
              value={memberUserId}
              onChange={(e) => setMemberUserId(e.target.value)}
            >
              {(allUsers || []).map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.first_name} {u.last_name} ({u.email})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              label="Role in Team"
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value)}
            >
              <MenuItem value="lead">Team Lead</MenuItem>
              <MenuItem value="member">Member</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMemberOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!memberUserId || addMemberMut.isPending}
            onClick={() => addMemberMut.mutate()}
          >
            Add to Team
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
