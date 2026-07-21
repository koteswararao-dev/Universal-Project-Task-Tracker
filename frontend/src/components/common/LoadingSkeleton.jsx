import { Skeleton, Box, Grid, Card, CardContent } from '@mui/material';

export function TableSkeleton({ rows = 5 }) {
  return (
    <Box>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height={48} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

export function DashboardSkeleton() {
  return (
    <Grid container spacing={2}>
      {Array.from({ length: 8 }).map((_, i) => (
        <Grid item xs={12} sm={6} md={3} key={i}>
          <Card>
            <CardContent>
              <Skeleton width="40%" />
              <Skeleton height={40} width="60%" />
            </CardContent>
          </Card>
        </Grid>
      ))}
      <Grid item xs={12} md={6}>
        <Skeleton variant="rounded" height={280} />
      </Grid>
      <Grid item xs={12} md={6}>
        <Skeleton variant="rounded" height={280} />
      </Grid>
    </Grid>
  );
}
