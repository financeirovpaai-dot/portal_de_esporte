import { FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth';

function homePath(role: string) {
  return role === 'admin' ? '/admin' : role === 'referee' ? '/arbitro' : role === 'team' ? '/equipe' : '/minha-area';
}

export default function ActivateAccount() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { activateAccount } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!token) return setError('O link de ativação está incompleto.');
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.');
    if (password !== confirmPassword) return setError('A confirmação da senha não confere.');

    setSaving(true);
    try {
      const user = await activateAccount(token, password);
      navigate(homePath(user.role), { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent>
          <Typography variant="h5" fontWeight={800} gutterBottom>Ative seu acesso</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Defina uma senha com pelo menos 8 caracteres. O convite expira após 24 horas.
          </Typography>
          <Box component="form" onSubmit={submit}>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Nova senha"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                inputProps={{ minLength: 8 }}
                required
              />
              <TextField
                label="Confirme a senha"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                inputProps={{ minLength: 8 }}
                required
              />
              <Button type="submit" variant="contained" size="large" disabled={saving || !token}>
                {saving ? 'Ativando…' : 'Ativar acesso'}
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
