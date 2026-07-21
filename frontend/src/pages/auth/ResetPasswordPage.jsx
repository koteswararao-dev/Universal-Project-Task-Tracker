import { useSearchParams, Link as RouterLink, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Box, Card, CardContent, TextField, Button, Typography, Alert } from '@mui/material';
import { authApi } from '../../api';
import { useToast } from '../../contexts/ToastContext';
import { useState } from 'react';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { token: params.get('token') || '' },
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      await authApi.resetPassword(values);
      showToast('Password reset successfully', 'success');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" px={2}
      sx={{ background: 'linear-gradient(135deg, #0d47a1, #00838f)' }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" fontWeight={700} gutterBottom>Reset Password</Typography>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField fullWidth label="Reset Token" margin="normal" {...register('token', { required: true })} />
            <TextField fullWidth label="New Password" type="password" margin="normal" {...register('password', { required: true, minLength: 8 })} />
            <Button type="submit" fullWidth variant="contained" disabled={isSubmitting} sx={{ mt: 2 }}>
              Reset Password
            </Button>
            <Button component={RouterLink} to="/login" fullWidth sx={{ mt: 1 }}>Back to Login</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
