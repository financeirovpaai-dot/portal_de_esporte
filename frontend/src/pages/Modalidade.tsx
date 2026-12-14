import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Container, Grid, Stack, Typography } from '@mui/material';
import { api, MODALIDADES } from '../api';
import { useAuth } from '../auth';
import { Competicao, PublicBar } from './PublicHome';

export default function Modalidade() {
  const { modalidade = '' } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [comps, setComps] = useState<Competicao[]>([]);
  const [modalidades, setModalidades] = useState<{ chave: string; nome: string; icone: string; ativa: boolean }[]>([]);
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  const m = modalidades.find((item) => item.chave === modalidade) ?? {
    chave: modalidade,
    nome: MODALIDADES[modalidade]?.label ?? 'Competições',
    icone: MODALIDADES[modalidade]?.icon ?? '',
    ativa: true,
  };

  useEffect(() => {
    api<Competicao[]>(`/competicoes?modalidade=${modalidade}`).then(setComps).catch((e) => setErro((e as Error).message));
    api<{ chave: string; nome: string; icone: string; ativa: boolean }[]>('/modalidades')
      .then(setModalidades)
      .catch((e) => setErro((atual) => atual || (e as Error).message));
  }, [modalidade]);

  const inscrever = (compId: string) => {
    if (!user) return nav('/login');
    if (user.role !== 'athlete') return setMsg('Apenas atletas cadastrados podem se inscrever. Entre com uma conta de atleta.');
    nav(`/inscricao/${compId}`);
  };

  return (
    <>
      <PublicBar />
      <Container sx={{ py: 5 }}>
        <Button component={Link} to="/" sx={{ mb: 2, textTransform: 'none' }}>← Voltar ao portal</Button>
        <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Typography variant="h3" fontWeight={800}>{m.icone} {m.nome}</Typography>
          <Chip label={`${comps.length} competição(ões)`} color="primary" variant="outlined" />
        </Box>

        {erro && <Alert severity="error" sx={{ mb: 3 }}>{erro}</Alert>}
        {msg && <Alert severity="info" sx={{ mb: 3 }} onClose={() => setMsg('')}>{msg}</Alert>}

        {comps.length === 0 ? (
          <Card>
            <CardContent>
              <Typography color="text.secondary">Nenhuma competição cadastrada para esta modalidade.</Typography>
            </CardContent>
          </Card>
        ) : (
          <Grid container spacing={3}>
            {comps.map((c) => (
              <Grid item xs={12} md={6} key={c.id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1, flexWrap: 'wrap' }}>
                      <Chip label={c.status === 'ACTIVE' ? 'Inscrições abertas' : c.status === 'CLOSED' ? 'Encerrada' : 'Em breve'} color={c.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                      {c.cidade && <Chip variant="outlined" label={c.cidade} size="small" />}
                    </Box>
                    <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>{c.nome}</Typography>
                    <Typography color="text.secondary" sx={{ mb: 2 }}>{c.descricao || 'Competição com calendário, tabela e resultados em tempo real.'}</Typography>
                    {c.dataInicio && <Typography variant="body2" color="text.secondary">Início: {new Date(c.dataInicio).toLocaleDateString('pt-BR')}</Typography>}
                  </CardContent>
                  <Box sx={{ p: 2, pt: 0, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Button variant="outlined" component={Link} to={`/competicao/${c.id}`} sx={{ flexGrow: 1, textTransform: 'none' }}>Tabela e jogos</Button>
                    {c.status === 'ACTIVE' && <Button variant="contained" color="secondary" onClick={() => inscrever(c.id)} sx={{ textTransform: 'none' }}>Inscrever-se</Button>}
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Container>
    </>
  );
}
