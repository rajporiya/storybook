import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Container, Box, Typography, TextField, Button, Paper } from '@mui/material';
import { signupSchema, type SignupValues } from '../schemas/auth';
import { useAppStore } from '../store/useAppStore';

export function SignupPage() {
  const setUser = useAppStore((s) => s.setUser);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });
  const onSubmit = async (data: SignupValues) => {
    setUser({ name: data.name, email: data.email });
    alert('Account created (demo): ' + data.email);
  };
  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper elevation={3} sx={{ p: 4, borderRadius: 3 }}>
        <Typography variant="h4" sx={{ mb: 3, color: '#2b2014', fontFamily: 'Fraunces, Georgia, serif' }}>Start For Free</Typography>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Name" {...register('name')} error={!!errors.name} helperText={errors.name?.message} />
          <TextField label="Email" type="email" {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
          <TextField label="Password" type="password" {...register('password')} error={!!errors.password} helperText={errors.password?.message} />
          <Button type="submit" variant="contained" disabled={isSubmitting} sx={{ backgroundColor: '#5a4630', textTransform: 'none' }}>
            Create account
          </Button>
        </Box>
      </Paper>
    </Container>
  );
}
