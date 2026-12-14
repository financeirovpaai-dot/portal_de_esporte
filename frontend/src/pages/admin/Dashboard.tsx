import { useEffect, useState } from 'react';
import { Alert, Box, Card, CardContent, Chip, Grid, Typography } from '@mui/material';
import { api } from '../../api';

interface Stats {
  competicoesAtivas: number; proximosJogos: number; inscricoes: number; pagamentosRecebidos: number;
  valoresPendentes: number; atletas: number; equipes: number; arbitrosDisponiveis: number; eventosProximos: number;
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api<Stats>('/dashboard').then(setS).catch((e) => setErr(e.message)); }, []);

  const cards: Array<{ title: string; value: string | number | undefined; accent: string }> = [
    { title: 'Competições ativas', value: s?.competicoesAtivas, accent: '#111827' },
    { title: 'Próximos jogos', value: s?.proximosJogos, accent: '#d61f3a' },
    { title: 'Inscrições realizadas', value: s?.inscricoes, accent: '#0b6e4f' },
    { title: 'Pagamentos recebidos', value: s ? brl(s.pagamentosRecebidos) : undefined, accent: '#7c3aed' },
    { title: 'Valores pendentes', value: s ? brl(s.valoresPendentes) : undefined, accent: '#f59e0b' },
    { title: 'Atletas cadastrados', value: s?.atletas, accent: '#0f766e' },
    { title: 'Equipes cadastradas', value: s?.equipes, accent: '#2563eb' },
    { title: 'Árbitros disponíveis', value: s?.arbitrosDisponiveis, accent: '#ef4444' },
    { title: 'Eventos próximos', value: s?.eventosProximos, accent: '#14b8a6' },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>VISÃO GERAL</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Painel de controle</Typography>
        </Box>
        <Chip label="Operação em tempo real" color="secondary" sx={{ fontWeight: 700 }} />
      </Box>

      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}

      <Grid container spacing={2.5}>
        {cards.map(({ title, value, accent }) => (
          <Grid item xs={12} sm={6} md={4} key={title}>
            <Card sx={{ height: '100%', borderRadius: 4, border: '1px solid rgba(15,23,42,0.04)', boxShadow: '0 18px 36px rgba(15,23,42,0.06)' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography color="text.secondary" sx={{ fontWeight: 600 }}>{title}</Typography>
                  <Box sx={{ width: 12, height: 12, borderRadius: '50%', background: accent }} />
                </Box>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#111827' }}>{value ?? '…'}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </>
  );
}
