import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Stepper,
  Step,
  StepLabel,
  TextField,
  MenuItem,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Alert,
  Stack,
  Chip,
  LinearProgress,
} from '@mui/material';
import { CloudUpload, CheckCircle } from '@mui/icons-material';
import { csvApi, projectApi } from '../../api';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../constants';

const steps = ['Select Project & Upload', 'Map Columns', 'Validate', 'Import'];

export default function CsvImportPage() {
  const [params] = useSearchParams();
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const [activeStep, setActiveStep] = useState(0);
  const [projectId, setProjectId] = useState(params.get('projectId') || '');
  const [file, setFile] = useState(null);
  const [importId, setImportId] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [preview, setPreview] = useState([]);
  const [fields, setFields] = useState([]);
  const [mapping, setMapping] = useState({});
  const [validation, setValidation] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data: projects } = useQuery({
    queryKey: ['projects-csv'],
    queryFn: async () => (await projectApi.list({ limit: 100 })).data.data,
  });

  useEffect(() => {
    csvApi.mappableFields().then((r) => setFields(r.data.data));
  }, []);

  const upload = async () => {
    if (!projectId || !file) {
      showToast('Select a project and CSV file', 'warning');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('project_id', projectId);
      const { data } = hasRole(ROLES.SUPER_ADMIN)
        ? await csvApi.upload(fd)
        : await csvApi.uploadForProject(projectId, fd);
      setImportId(data.data.import.id);
      setHeaders(data.data.headers);
      setPreview(data.data.preview);
      // Prefer server-side suggested mapping (handles BOM / aliases like "Task Name")
      const guess = { ...(data.data.suggestedMapping || {}) };
      const norm = (s) => String(s || '').toLowerCase().replace(/[\s_\-]/g, '');
      (data.data.mappableFields || fields).forEach((f) => {
        if (guess[f.key]) return;
        const match = data.data.headers.find(
          (h) =>
            norm(h) === norm(f.label) ||
            norm(h) === norm(f.key) ||
            (f.key === 'title' && ['taskname', 'title', 'name', 'task'].includes(norm(h)))
        );
        if (match) guess[f.key] = match;
      });
      setMapping(guess);
      setActiveStep(1);
      showToast(
        guess.title
          ? `CSV uploaded — Task Name mapped to "${guess.title}"`
          : 'CSV uploaded — please map Task Name',
        guess.title ? 'success' : 'warning'
      );
    } catch (e) {
      showToast(e.response?.data?.message || 'Upload failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveMapping = async () => {
    setBusy(true);
    try {
      await csvApi.map(importId, mapping);
      setActiveStep(2);
      showToast('Mapping saved', 'success');
    } catch (e) {
      showToast(e.response?.data?.message || 'Mapping failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const runValidate = async () => {
    setBusy(true);
    try {
      const { data } = await csvApi.validate(importId);
      setValidation(data.data);
      setActiveStep(3);
      showToast('Validation complete', 'success');
    } catch (e) {
      showToast(e.response?.data?.message || 'Validation failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const { data } = await csvApi.import(importId, true);
      setImportResult(data.data);
      showToast(`Imported ${data.data.imported_rows} tasks`, 'success');
    } catch (e) {
      showToast(e.response?.data?.message || 'Import failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        CSV Import
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Upload a CSV, map columns (Task Name is required), validate, then import.
        Assignees are added to the project automatically so they can see their tasks.
        Use <code>database/sample_tasks.csv</code> as a template.
      </Typography>

      <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>

      {busy && <LinearProgress sx={{ mb: 2 }} />}

      {activeStep === 0 && (
        <Card>
          <CardContent>
            <Stack spacing={2} maxWidth={480}>
              <TextField
                select
                label="Project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                fullWidth
              >
                {(projects || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </TextField>
              <Button variant="outlined" component="label" startIcon={<CloudUpload />}>
                {file ? file.name : 'Choose CSV File'}
                <input
                  type="file"
                  hidden
                  accept=".csv,text/csv"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </Button>
              <Button variant="contained" onClick={upload} disabled={busy}>
                Upload & Continue
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {activeStep === 1 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Map CSV Columns</Typography>
            <Alert severity="info" sx={{ mb: 2 }}>
              Map each task field to a column from your CSV. <strong>Task Name</strong> is required.
              {mapping.title ? (
                <> Currently mapped to <strong>{mapping.title}</strong>.</>
              ) : (
                <> Select the column that contains the task title.</>
              )}
            </Alert>
            <Stack spacing={2} maxWidth={560}>
              {fields.map((f) => (
                <TextField
                  key={f.key}
                  select
                  label={`${f.label}${f.required ? ' *' : ''}`}
                  value={mapping[f.key] || ''}
                  onChange={(e) =>
                    setMapping((m) => ({ ...m, [f.key]: e.target.value }))
                  }
                  fullWidth
                  size="small"
                >
                  <MenuItem value="">— Skip —</MenuItem>
                  {headers.map((h) => (
                    <MenuItem key={h} value={h}>{h}</MenuItem>
                  ))}
                </TextField>
              ))}
            </Stack>

            <Typography variant="subtitle2" mt={3} mb={1}>Preview (first rows)</Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {headers.map((h) => (
                      <TableCell key={h}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {preview.slice(0, 5).map((row, i) => (
                    <TableRow key={i}>
                      {headers.map((h) => (
                        <TableCell key={h}>{row[h]}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>

            <Stack direction="row" spacing={2} mt={3}>
              <Button onClick={() => setActiveStep(0)}>Back</Button>
              <Button variant="contained" onClick={saveMapping} disabled={!mapping.title}>
                Save Mapping
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {activeStep === 2 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Validate Data</Typography>
            <Typography color="text.secondary" mb={2}>
              Checks for missing required fields, invalid dates, unknown statuses, and duplicate task names.
            </Typography>
            <Button variant="contained" onClick={runValidate} disabled={busy}>
              Run Validation
            </Button>
          </CardContent>
        </Card>
      )}

      {activeStep >= 3 && validation && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Validation Results</Typography>
            <Stack direction="row" spacing={1} mb={2} flexWrap="wrap" useFlexGap>
              <Chip label={`Total: ${validation.total_rows}`} />
              <Chip color="success" label={`Valid: ${validation.valid_rows}`} />
              <Chip color="error" label={`Invalid: ${validation.invalid_rows}`} />
              <Chip color="warning" label={`Duplicates: ${validation.duplicate_rows}`} />
            </Stack>

            {(validation.error_log || []).length > 0 && (
              <Box sx={{ maxHeight: 240, overflow: 'auto', mb: 2 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Row</TableCell>
                      <TableCell>Errors</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {validation.error_log.slice(0, 50).map((e, i) => (
                      <TableRow key={i}>
                        <TableCell>{e.row}</TableCell>
                        <TableCell>{(e.errors || []).join(', ')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}

            {!importResult ? (
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckCircle />}
                onClick={runImport}
                disabled={busy || validation.valid_rows === 0}
              >
                Import Valid Rows
              </Button>
            ) : (
              <Alert severity="success">
                Import complete — {importResult.imported_rows} tasks created in the project.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
