import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
} from '@mui/material';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';
import { useState } from 'react';
import dayjs from 'dayjs';
import { taskApi } from '../../api';
import { PriorityChip, StatusChip } from '../../components/common/StatusChips';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(dayjs().startOf('month'));

  const { data, isLoading } = useQuery({
    queryKey: ['tasks-calendar'],
    queryFn: async () => (await taskApi.list({ limit: 200 })).data.data,
  });

  const tasksByDay = useMemo(() => {
    const map = {};
    (data || []).forEach((t) => {
      if (!t.due_date) return;
      const key = dayjs(t.due_date).format('YYYY-MM-DD');
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return map;
  }, [data]);

  const start = cursor.startOf('month');
  const daysInMonth = cursor.daysInMonth();
  const startPad = start.day();
  const cells = Array.from({ length: startPad + daysInMonth }, (_, i) => {
    if (i < startPad) return null;
    return start.add(i - startPad, 'day');
  });

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Calendar
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Tasks by due date
      </Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <IconButton onClick={() => setCursor((c) => c.subtract(1, 'month'))}>
              <ChevronLeft />
            </IconButton>
            <Typography variant="h6" fontWeight={700}>
              {cursor.format('MMMM YYYY')}
            </Typography>
            <IconButton onClick={() => setCursor((c) => c.add(1, 'month'))}>
              <ChevronRight />
            </IconButton>
          </Box>

          <Grid container columns={7}>
            {WEEKDAYS.map((d) => (
              <Grid item xs={12 / 7} key={d}>
                <Typography textAlign="center" fontWeight={600} color="text.secondary" py={1}>
                  {d}
                </Typography>
              </Grid>
            ))}
            {cells.map((day, i) => {
              const key = day?.format('YYYY-MM-DD');
              const dayTasks = key ? tasksByDay[key] || [] : [];
              const isToday = day?.isSame(dayjs(), 'day');
              return (
                <Grid item xs={12 / 7} key={i}>
                  <Box
                    minHeight={96}
                    p={1}
                    border={1}
                    borderColor="divider"
                    bgcolor={isToday ? 'action.selected' : day ? 'background.paper' : 'action.hover'}
                  >
                    {day && (
                      <>
                        <Typography variant="body2" fontWeight={isToday ? 700 : 500}>
                          {day.date()}
                        </Typography>
                        {dayTasks.slice(0, 3).map((t) => (
                          <Box
                            key={t.id}
                            onClick={() => navigate(`/tasks/${t.id}`)}
                            sx={{
                              mt: 0.5,
                              p: 0.5,
                              borderRadius: 1,
                              bgcolor: 'primary.main',
                              color: '#fff',
                              cursor: 'pointer',
                              opacity: 0.9,
                            }}
                          >
                            <Typography variant="caption" noWrap display="block">
                              {t.task_key}
                            </Typography>
                          </Box>
                        ))}
                        {dayTasks.length > 3 && (
                          <Typography variant="caption" color="text.secondary">
                            +{dayTasks.length - 3} more
                          </Typography>
                        )}
                      </>
                    )}
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Upcoming (with due dates)
          </Typography>
          {(data || [])
            .filter((t) => t.due_date)
            .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
            .slice(0, 15)
            .map((t) => (
              <Box
                key={t.id}
                display="flex"
                justifyContent="space-between"
                alignItems="center"
                py={1.5}
                borderBottom={1}
                borderColor="divider"
                sx={{ cursor: 'pointer' }}
                onClick={() => navigate(`/tasks/${t.id}`)}
              >
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    {t.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t.task_key} · {t.due_date}
                  </Typography>
                </Box>
                <Box display="flex" gap={1} alignItems="center">
                  <PriorityChip priority={t.priority} />
                  <StatusChip status={t.status} />
                </Box>
              </Box>
            ))}
        </CardContent>
      </Card>
    </Box>
  );
}
