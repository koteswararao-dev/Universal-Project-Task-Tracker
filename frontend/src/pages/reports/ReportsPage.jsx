import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  TextField,
  MenuItem,
  Stack,
  Grid,
} from '@mui/material';
import { FileDownload } from '@mui/icons-material';
import { projectApi, reportApi } from '../../api';
import { useToast } from '../../contexts/ToastContext';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [params] = useSearchParams();
  const { showToast } = useToast();
  const [projectId, setProjectId] = useState(params.get('projectId') || '');

  const { data: projects } = useQuery({
    queryKey: ['projects-reports'],
    queryFn: async () => (await projectApi.list({ limit: 100 })).data.data,
  });

  const { data: report } = useQuery({
    queryKey: ['project-report', projectId],
    queryFn: async () => (await reportApi.project(projectId)).data.data,
    enabled: !!projectId,
  });

  const exportFile = async (type) => {
    try {
      const q = projectId ? { project_id: projectId } : {};
      const fn =
        type === 'csv'
          ? reportApi.exportCsv
          : type === 'excel'
            ? reportApi.exportExcel
            : reportApi.exportPdf;
      const { data } = await fn(q);
      const ext = type === 'excel' ? 'xlsx' : type;
      downloadBlob(data, `tasks-report.${ext}`);
      showToast(`Exported ${ext.toUpperCase()}`, 'success');
    } catch {
      showToast('Export failed', 'error');
    }
  };

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>Reports</Typography>
      <Typography color="text.secondary" mb={3}>
        Project, user, priority, completion, and overdue reports — export to CSV, Excel, or PDF.
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={3}>
        <TextField
          select
          label="Project"
          size="small"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          sx={{ minWidth: 240 }}
        >
          <MenuItem value="">Select project</MenuItem>
          {(projects || []).map((p) => (
            <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
          ))}
        </TextField>
        <Button startIcon={<FileDownload />} variant="outlined" onClick={() => exportFile('csv')}>CSV</Button>
        <Button startIcon={<FileDownload />} variant="outlined" onClick={() => exportFile('excel')}>Excel</Button>
        <Button startIcon={<FileDownload />} variant="outlined" onClick={() => exportFile('pdf')}>PDF</Button>
      </Stack>

      {report && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6">{report.project?.name}</Typography>
                <Typography>Total Tasks: {report.summary?.totalTasks}</Typography>
                <Typography>Completed: {report.summary?.completed}</Typography>
                <Typography>Members: {report.summary?.members}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>By Status</Typography>
                {Object.entries(report.summary?.byStatus || {}).map(([k, v]) => (
                  <Typography key={k}>{k}: {v}</Typography>
                ))}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>By Priority</Typography>
                {Object.entries(report.summary?.byPriority || {}).map(([k, v]) => (
                  <Typography key={k}>{k}: {v}</Typography>
                ))}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
