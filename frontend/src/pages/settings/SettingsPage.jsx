import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Stack,
} from '@mui/material';
import { settingsApi } from '../../api';
import { useToast } from '../../contexts/ToastContext';
import { APP_NAME } from '../../constants';

export default function SettingsPage() {
  const { showToast } = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await settingsApi.get()).data.data,
  });

  const updateMut = useMutation({
    mutationFn: (payload) => settingsApi.update(payload),
    onSuccess: () => {
      showToast('Setting saved', 'success');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (e) => showToast(e.response?.data?.message || 'Failed to save', 'error'),
  });

  const appName = Array.isArray(data)
    ? data.find((s) => s.key === 'app.name')?.value
    : data?.['app.name'];

  const displayName =
    typeof appName === 'string' ? appName.replace(/^"|"$/g, '') : APP_NAME;

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Settings
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Application configuration (Super Admin only)
      </Typography>
      <Card sx={{ maxWidth: 560 }}>
        <CardContent>
          <Stack spacing={2}>
            <TextField
              label="Application Name"
              defaultValue={displayName}
              key={displayName}
              id="app-name-setting"
              fullWidth
            />
            <Button
              variant="contained"
              onClick={() =>
                updateMut.mutate({
                  key: 'app.name',
                  value: document.getElementById('app-name-setting').value,
                  description: 'Application display name',
                })
              }
            >
              Save
            </Button>
          </Stack>

          {Array.isArray(data) && (
            <Box mt={4}>
              <Typography variant="subtitle2" gutterBottom>
                All Settings
              </Typography>
              {data.map((s) => (
                <Typography key={s.id} variant="body2" sx={{ fontFamily: 'monospace' }}>
                  {s.key}: {JSON.stringify(s.value)}
                </Typography>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
