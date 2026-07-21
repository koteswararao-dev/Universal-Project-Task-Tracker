import { Chip } from '@mui/material';
import { PRIORITIES } from '../../constants';

const STATUS_COLORS = {
  new: 'info',
  assigned: 'info',
  in_progress: 'warning',
  code_review: 'secondary',
  testing: 'secondary',
  completed: 'success',
  closed: 'default',
  blocked: 'error',
  on_hold: 'warning',
  cancelled: 'default',
  reopened: 'error',
};

export function PriorityChip({ priority }) {
  const p = PRIORITIES.find((x) => x.value === priority);
  return (
    <Chip
      size="small"
      label={p?.label || priority}
      sx={{ bgcolor: p?.color, color: '#fff', fontWeight: 600 }}
    />
  );
}

export function StatusChip({ status }) {
  const slug = status?.slug || status;
  const label = status?.name || status;
  return <Chip size="small" label={label} color={STATUS_COLORS[slug] || 'default'} />;
}
