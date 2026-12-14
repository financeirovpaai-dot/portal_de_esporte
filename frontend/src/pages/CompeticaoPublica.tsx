import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Container, Grid, Paper, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Typography } from '@mui/material';
import { api, MODALIDADES } from '../api';
import { PublicBar } from './PublicHome';

function enderecoCampo(campo: any) {
  return [campo?.endereco, campo?.numero, campo?.complemento].filter(Boolean).join(', ');
}

function mapaCampo(campo: any): string | null {
  if (campo?.latitude == null || campo?.longitude == null) return null;
  return `https://www.openstreetmap.org/?mlat=${campo.latitude}&mlon=${campo.longitude}#map=16/${campo.latitude}/${campo.longitude}`;
}

export default function CompeticaoPublica() {
  const { id } = useParams();
  const [d, setD] = useState<any>(null);
  const [aba, setAba] = useState(0);
  const [erro, setErro] = useState('');
  const [modalidades, setModalidades] = useState<{ chave: string; nome: string; icone: string }[]>([]);
  useEffect(() => {
    api(`/ranking/competicao/${id}`).then(setD).catch((e) => setErro(e.message));
    api<{ chave: string; nome: string; icone: string }[]>('/modalidades')
      .then(setModalidades)
      .catch((e) => setErro((atual) => atual || e.message));
  }, [id]);

  if (!d) return <><PublicBar /><Container sx={{ py: 4 }}>{erro ? <Alert severity="error">{erro}</Alert> : null}</Container></>;
  const { competicao: c, categorias, jogos } = d;
  const cat = categorias[Math.min(aba, categorias.length - 1)];
  const modalidadeCatalogo = modalidades.find((item) => item.chave === c.modalidade);
  const modalidadeLabel = modalidadeCatalogo?.nome ?? MODALIDADES[c.modalidade]?.label ?? '';
  const modalidadeIcon = modalidadeCatalogo?.icone ?? MODALIDADES[c.modalidade]?.icon ?? '';
  const jogosRecentes = [...jogos].sort((a: any, b: any) => new Date(a.dataHora || 0).getTime() - new Date(b.dataHora || 0).getTime()).slice(-5);

  return (
    <>
      <PublicBar />
      <Box sx={{ background: 'linear-gradient(135deg, rgba(11,110,79,0.15), rgba(15,23,42,0.04))', py: 4 }}>
        <Container>
          <Button component={Link} to={`/competicoes/${c.modalidade}`} sx={{ mb: 2, textTransform: 'none' }}>← {modalidadeLabel}</Button>
          <Card sx={{ overflow: 'hidden' }}>
            <Box sx={{ background: 'linear-gradient(135deg, #0f172a 0%, #0b6e4f 100%)', p: { xs: 3, md: 4 }, color: 'white' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <Typography variant="h3" fontWeight={800}>{modalidadeIcon} {c.nome}</Typography>
                <Chip label={c.status === 'CLOSED' ? 'Encerrada' : c.status === 'ACTIVE' ? 'Em andamento' : 'Em breve'} color={c.status === 'ACTIVE' ? 'success' : 'default'} />
                {c.cidade && <Chip variant="outlined" label={c.cidade} sx={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }} />}
              </Box>
              <Grid container spacing={2}>
                <Grid item xs={12} md={4}>
                  <Card sx={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <CardContent>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>Categorias</Typography>
                      <Typography variant="h5" fontWeight={800}>{categorias.length}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Card sx={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <CardContent>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>Jogos</Typography>
                      <Typography variant="h5" fontWeight={800}>{jogos.length}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Card sx={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <CardContent>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>Status</Typography>
                      <Typography variant="h5" fontWeight={800}>{c.status === 'ACTIVE' ? 'Abertas' : c.status === 'CLOSED' ? 'Finalizada' : 'Em breve'}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </Box>
          </Card>
        </Container>
      </Box>

      <Container sx={{ py: 4 }}>
        {categorias.length > 1 && (
          <Tabs value={Math.min(aba, categorias.length - 1)} onChange={(_, v) => setAba(v)} sx={{ mb: 2 }}>
            {categorias.map((k: any) => <Tab key={k.id} label={k.nome} />)}
          </Tabs>
        )}

        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} md={8}>
            <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>Classificação</Typography>
            {cat?.classificacao.length === 0 ? <Alert severity="info">A classificação aparece quando os primeiros jogos forem finalizados.</Alert> : (
              <Paper>
                <Table size="small">
                  <TableHead><TableRow>
                    <TableCell>#</TableCell><TableCell>Equipe</TableCell><TableCell align="right">P</TableCell><TableCell align="right">J</TableCell>
                    <TableCell align="right">V</TableCell><TableCell align="right">E</TableCell><TableCell align="right">D</TableCell>
                    <TableCell align="right">GP</TableCell><TableCell align="right">GC</TableCell><TableCell align="right">SG</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {cat?.classificacao.map((l: any) => (
                      <TableRow key={l.equipeId} hover>
                        <TableCell>{l.posicao}</TableCell><TableCell><b>{l.equipe}</b></TableCell><TableCell align="right"><b>{l.pts}</b></TableCell>
                        <TableCell align="right">{l.pj}</TableCell><TableCell align="right">{l.v}</TableCell><TableCell align="right">{l.e}</TableCell><TableCell align="right">{l.d}</TableCell>
                        <TableCell align="right">{l.gp}</TableCell><TableCell align="right">{l.gc}</TableCell><TableCell align="right">{l.sg}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Paper>
            )}
          </Grid>

          <Grid item xs={12} md={4}>
            <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>Últimos jogos</Typography>
            <Stack spacing={2}>
              {jogosRecentes.length === 0 ? <Alert severity="info">Sem jogos recentes.</Alert> : jogosRecentes.map((j: any) => (
                <Card key={j.id}>
                  <CardContent>
                    <Typography variant="caption" color="text.secondary">{j.dataHora ? new Date(j.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</Typography>
                    <Typography variant="body1" fontWeight={700} sx={{ my: 1 }}>{j.equipeA} {j.placar ? ` ${j.placar.a} x ${j.placar.b} ` : ' x '} {j.equipeB}</Typography>
                    <Typography variant="body2" color="text.secondary">{j.local || enderecoCampo(j.campoEquipeA) || 'Local não informado'}</Typography>
                    {mapaCampo(j.campoEquipeA) && (
                      <Button component="a" href={mapaCampo(j.campoEquipeA) ?? undefined} target="_blank" rel="noreferrer" size="small" sx={{ mt: 1, textTransform: 'none' }}>
                        Ver campo no mapa
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Grid>
        </Grid>

        <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>⚽ Artilharia</Typography>
        {cat?.artilharia.length === 0 ? <Alert severity="info" sx={{ mb: 3 }}>Ainda sem gols registrados.</Alert> : (
          <Paper sx={{ mb: 3 }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>#</TableCell><TableCell>Atleta</TableCell><TableCell>Equipe</TableCell><TableCell align="right">Gols</TableCell></TableRow></TableHead>
              <TableBody>
                {cat?.artilharia.map((a: any) => (
                  <TableRow key={a.atletaId} hover><TableCell>{a.posicao}</TableCell><TableCell>{a.atleta}</TableCell><TableCell>{a.equipe ?? '—'}</TableCell><TableCell align="right"><b>{a.gols}</b></TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        )}

        <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>Jogos e resultados</Typography>
        {jogos.length === 0 ? <Alert severity="info">Nenhum jogo agendado.</Alert> : (
          <Paper>
            <Table size="small">
              <TableHead><TableRow><TableCell>Data</TableCell><TableCell>Categoria</TableCell><TableCell align="right">Mandante</TableCell><TableCell align="center">Placar</TableCell><TableCell>Visitante</TableCell><TableCell>Local</TableCell></TableRow></TableHead>
              <TableBody>
                {jogos.map((j: any) => (
                  <TableRow key={j.id} hover>
                    <TableCell>{j.dataHora ? new Date(j.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</TableCell>
                    <TableCell>{j.categoria}</TableCell>
                    <TableCell align="right"><b>{j.equipeA}</b></TableCell>
                    <TableCell align="center">{j.placar ? <b>{j.placar.a} × {j.placar.b}</b> : 'x'}</TableCell>
                    <TableCell><b>{j.equipeB}</b></TableCell>
                    <TableCell>
                      {j.local || enderecoCampo(j.campoEquipeA) || '—'}
                      {mapaCampo(j.campoEquipeA) && (
                        <Button component="a" href={mapaCampo(j.campoEquipeA) ?? undefined} target="_blank" rel="noreferrer" size="small" sx={{ display: 'block', textTransform: 'none', px: 0 }}>
                          Ver campo no mapa
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        )}
      </Container>
    </>
  );
}
