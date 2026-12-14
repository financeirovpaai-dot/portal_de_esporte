import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import { useAuth } from '../auth';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const u = await login(email, password);
      nav(u.mustChangePassword
        ? '/alterar-senha'
        : u.role === 'admin' ? '/admin' : u.role === 'referee' ? '/arbitro' : u.role === 'team' ? '/equipe' : '/minha-area');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const demo = (e: string, p: string) => { setEmail(e); setPassword(p); };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: { xs: 2, md: 4 }, background: 'linear-gradient(135deg, #0f172a 0%, #172554 55%, #1e3a8a 100%)' }}>
      <Card sx={{ width: 'min(100%, 980px)', overflow: 'hidden', borderRadius: 5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '0.95fr 1.05fr' }, boxShadow: '0 32px 80px rgba(0,0,0,0.28)' }}>
        <Box sx={{
          minHeight: { xs: 180, md: 570 },
          p: { xs: 3, md: 5 },
          color: 'white',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(180deg, rgba(15,23,42,0.24), rgba(15,23,42,0.9)), url("https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=1200&q=85") center/cover',
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <EmojiEventsRounded color="secondary" />
            <Typography fontWeight={800}>Portal do Esporte</Typography>
          </Box>
          <Box>
            <Typography variant="h3" fontWeight={800} sx={{ fontSize: { xs: '1.8rem', md: '2.5rem' }, lineHeight: 1.12 }}>
              Seu próximo desafio começa aqui.
            </Typography>
            <Typography sx={{ mt: 1.5, maxWidth: 360, color: 'rgba(255,255,255,0.78)' }}>
              Acompanhe competições, resultados e conquistas em um só lugar.
            </Typography>
          </Box>
        </Box>
        <CardContent sx={{ p: { xs: 3, md: 5 }, display: 'flex', alignItems: 'center' }}>
          <Box sx={{ width: '100%' }}>
            <Typography variant="h4" fontWeight={800} gutterBottom>Bem-vindo de volta</Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>Entre para acessar sua área do esporte.</Typography>
            <form onSubmit={submit}>
              <Stack spacing={2}>
                {error && <Alert severity="error">{error}</Alert>}
                <TextField label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required fullWidth />
                <TextField label="Senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required fullWidth />
                <Button type="submit" variant="contained" size="large" sx={{ py: 1.4, fontWeight: 700 }}>Entrar</Button>
                <Typography variant="body2" color="text.secondary">Novo por aqui? <Link to="/cadastro">Cadastre-se como atleta</Link></Typography>
                <Box sx={{ pt: 1 }}>
                  <Typography variant="caption" color="text.secondary">Acesso de demonstração</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                    <Button size="small" variant="outlined" onClick={() => demo('admin@evento.com', 'admin123')}>Administrador</Button>
                    <Button size="small" variant="outlined" onClick={() => demo('arbitro@evento.com', 'arbitro123')}>Árbitro</Button>
                  </Stack>
                </Box>
              </Stack>
            </form>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
