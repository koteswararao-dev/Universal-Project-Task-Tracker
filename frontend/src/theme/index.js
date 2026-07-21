import { createTheme } from '@mui/material/styles';

const fontFamily = '"Inter", "DM Sans", "Segoe UI", sans-serif';
const PRIMARY = '#4F46E5';

export const getTheme = (mode = 'light') =>
  createTheme({
    palette: {
      mode,
      primary: { main: PRIMARY, dark: '#4338CA', light: '#6366F1' },
      secondary: { main: '#10B981' },
      background: {
        default: mode === 'light' ? '#F8FAFC' : '#0F172A',
        paper: mode === 'light' ? '#FFFFFF' : '#1E293B',
      },
      success: { main: '#10B981' },
      warning: { main: '#F59E0B' },
      error: { main: '#EF4444' },
      text: { primary: '#111827', secondary: '#6B7280' },
    },
    typography: {
      fontFamily,
      h4: { fontWeight: 700, fontSize: '1.5rem' },
      h5: { fontWeight: 700, fontSize: '1.25rem' },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    shape: { borderRadius: 10 },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 8, boxShadow: 'none', fontWeight: 600 },
          contained: { '&:hover': { boxShadow: '0 4px 12px rgba(79,70,229,0.35)' } },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            border: '1px solid #E5E7EB',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            borderRight: '1px solid #E5E7EB',
            bgcolor: '#FFFFFF',
            color: '#374151',
          },
        },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiTableCell: {
        styleOverrides: {
          head: { fontWeight: 600, color: '#6B7280', bgcolor: '#F9FAFB' },
        },
      },
    },
  });
