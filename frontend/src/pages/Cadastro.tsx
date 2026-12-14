import { ChangeEvent, FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Avatar, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatarCpf, validarCpf } from '../cpf';

export default function Cadastro() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', foto: '', cpf: '', birthDate: '' });
  const [erro, setErro] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const selecionarFoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErro('Selecione uma imagem JPG, PNG ou WEBP.');
      return;
    }
    if (file.size > 1_000_000) {
      setErro('A foto deve ter no máximo 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const foto = reader.result;
      if (typeof foto === 'string') setF((atual) => ({ ...atual, foto }));
      else setErro('Não foi possível ler a foto selecionada.');
    };
    reader.onerror = () => setErro('Não foi possível ler a foto selecionada.');
    reader.readAsDataURL(file);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    if (f.password.length < 6) return setErro('A senha deve ter pelo menos 6 caracteres.');
    if (!validarCpf(f.cpf)) return setErro('Informe um CPF válido.');
    if (!f.birthDate) return setErro('Informe a data de nascimento.');
    try {
      await api('/auth/register', { method: 'POST', body: JSON.stringify(f) });
      await login(f.email, f.password);
      nav('/minha-area');
    } catch (err) {
      setErro((err as Error).message);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', p: 2 }}>
      <Card sx={{ width: 400 }}>
        <CardContent>
          <Typography variant="h5" fontWeight={800} gutterBottom>🏃 Cadastro de atleta</Typography>
          <form onSubmit={submit}>
            <Stack spacing={2}>
              {erro && <Alert severity="error">{erro}</Alert>}
              <TextField label="Nome completo" value={f.name} onChange={set('name')} required />
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar src={f.foto || undefined} alt="Prévia da foto do atleta" sx={{ width: 56, height: 56 }} />
                <Button component="label" variant="outlined">
                  {f.foto ? 'Trocar foto' : 'Adicionar foto'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={selecionarFoto} />
                </Button>
                <Typography variant="caption" color="text.secondary">JPG, PNG ou WEBP; até 1 MB</Typography>
              </Stack>
              <TextField label="E-mail" type="email" value={f.email} onChange={set('email')} required />
              <TextField
                label="CPF"
                value={f.cpf}
                onChange={(event) => setF((atual) => ({ ...atual, cpf: formatarCpf(event.target.value) }))}
                inputProps={{ inputMode: 'numeric', maxLength: 14 }}
                helperText="A data de nascimento não é codificada no CPF e deve ser informada separadamente."
                required
              />
              <TextField label="Data de nascimento" type="date" value={f.birthDate} onChange={set('birthDate')} InputLabelProps={{ shrink: true }} required />
              <TextField label="Senha" type="password" value={f.password} onChange={set('password')} required />
              <Button type="submit" variant="contained" size="large">Criar conta</Button>
              <Typography variant="body2">Já tem conta? <Link to="/login">Entrar</Link></Typography>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
