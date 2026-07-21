import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeModeProvider } from './contexts/ThemeModeContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/auth/LoginPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ProjectsPage from './pages/projects/ProjectsPage';
import ProjectDetailPage from './pages/projects/ProjectDetailPage';
import TasksPage from './pages/tasks/TasksPage';
import TaskDetailPage from './pages/tasks/TaskDetailPage';
import CsvImportPage from './pages/csv/CsvImportPage';
import UsersPage from './pages/users/UsersPage';
import ReportsPage from './pages/reports/ReportsPage';
import NotificationsPage from './pages/notifications/NotificationsPage';
import AuditPage from './pages/audit/AuditPage';
import SettingsPage from './pages/settings/SettingsPage';
import BoardPage from './pages/board/BoardPage';
import CalendarPage from './pages/calendar/CalendarPage';
import ActivityPage from './pages/activity/ActivityPage';
import { ROLES } from './constants';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter
                future={{
                  v7_startTransition: true,
                  v7_relativeSplatPath: true,
                }}
              >
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  <Route element={<ProtectedRoute />}>
                    <Route element={<MainLayout />}>
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />

                      <Route
                        element={<ProtectedRoute permissions={['dashboard.view', 'analytics.view']} />}
                      >
                        <Route path="/dashboard" element={<DashboardPage />} />
                      </Route>

                      <Route path="/projects" element={<ProjectsPage />} />
                      <Route path="/projects/:id" element={<ProjectDetailPage />} />

                      <Route
                        element={
                          <ProtectedRoute permissions={['tasks.view_own', 'tasks.create', 'tasks.edit']} />
                        }
                      >
                        <Route path="/tasks" element={<TasksPage />} />
                        <Route path="/my-tasks" element={<TasksPage mine />} />
                        <Route path="/tasks/:id" element={<TaskDetailPage />} />
                        <Route path="/board" element={<BoardPage />} />
                        <Route path="/calendar" element={<CalendarPage />} />
                      </Route>

                      <Route element={<ProtectedRoute permissions={['csv.upload']} />}>
                        <Route path="/csv-import" element={<CsvImportPage />} />
                      </Route>

                      <Route element={<ProtectedRoute permissions={['users.manage']} />}>
                        <Route path="/users" element={<UsersPage />} />
                      </Route>

                      <Route
                        element={
                          <ProtectedRoute permissions={['analytics.view', 'reports.export']} />
                        }
                      >
                        <Route path="/reports" element={<ReportsPage />} />
                      </Route>

                      <Route path="/notifications" element={<NotificationsPage />} />

                      <Route
                        element={
                          <ProtectedRoute permissions={['audit.view', 'dashboard.view']} />
                        }
                      >
                        <Route path="/activity" element={<ActivityPage />} />
                      </Route>

                      <Route element={<ProtectedRoute permissions={['audit.view']} />}>
                        <Route path="/audit" element={<AuditPage />} />
                      </Route>

                      <Route element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />}>
                        <Route path="/settings" element={<SettingsPage />} />
                      </Route>
                    </Route>
                  </Route>

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </LocalizationProvider>
      </ThemeModeProvider>
    </QueryClientProvider>
  );
}
