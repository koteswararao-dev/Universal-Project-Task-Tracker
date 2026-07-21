import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Box, Card, CardContent, TextField, Button, Typography, Alert, Link } from '@mui/material';
import { authApi } from '../../api';

export default function ForgotPasswordPage() {
  const [result, setResult] = useState(null);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  const onSubmit = async ({ email }) => {
    const { data } = await authApi.forgotPassword(email);
    setResult(data.data);
  };

  return (
    <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" px={2}
      sx={{ background: 'linear-gradient(135deg, #0d47a1, #00838f)' }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" fontWeight={700} gutterBottom>Forgot Password</Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Enter your email and we&apos;ll send a reset link.
          </Typography>
          {result && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {result.message}
              {result.resetToken && (
                <Typography variant="caption" display="block" mt={1}>
                  Dev token: {result.resetToken}
                </Typography>
              )}
            </Alert>
          )}
          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField fullWidth label="Email" type="email" margin="normal" {...register('email', { required: true })} />
            <Button type="submit" fullWidth variant="contained" disabled={isSubmitting} sx={{ mt: 2 }}>
              Send Reset Link
            </Button>
            <Button component={RouterLink} to="/login" fullWidth sx={{ mt: 1 }}>Back to Login</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
