import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TablePagination,
} from '@mui/material';
import { auditApi } from '../../api';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';

export default function AuditPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: ['audit', page],
    queryFn: async () => (await auditApi.list({ page: page + 1, limit: 25 })).data,
  });

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>Audit Logs</Typography>
      <Typography color="text.secondary" mb={3}>
        Track logins, CSV uploads, task changes, assignments, and more.
      </Typography>
      <Card>
        <CardContent>
          {isLoading ? <TableSkeleton /> : (
            <>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Time</TableCell>
                    <TableCell>User</TableCell>
                    <TableCell>Action</TableCell>
                    <TableCell>Entity</TableCell>
                    <TableCell>IP</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(data?.data || []).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{new Date(row.created_at).toLocaleString()}</TableCell>
                      <TableCell>
                        {row.user
                          ? `${row.user.first_name} ${row.user.last_name}`
                          : 'System'}
                      </TableCell>
                      <TableCell>{row.action}</TableCell>
                      <TableCell>
                        {row.entity_type}
                        {row.entity_id ? ` #${row.entity_id}` : ''}
                      </TableCell>
                      <TableCell>{row.ip_address || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={data?.pagination?.total || 0}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={25}
                rowsPerPageOptions={[25]}
              />
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
