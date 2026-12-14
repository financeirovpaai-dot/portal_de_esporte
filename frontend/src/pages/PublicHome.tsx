import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, AppBar, Box, Button, Card, CardActionArea, CardContent, CardMedia, Chip, Container, Grid, IconButton, Paper, Stack, Toolbar, Typography } from '@mui/material';
import ArrowBackIosNewRounded from '@mui/icons-material/ArrowBackIosNewRounded';
import ArrowForwardIosRounded from '@mui/icons-material/ArrowForwardIosRounded';
import { api, MODALIDADES } from '../api';
import { useAuth } from '../auth';
import { DEFAULT_HOME_CONFIGURATION, HomePageConfiguration, HomeSectionKey } from '../homeConfiguration';

export interface Competicao { id: string; nome: string; modalidade: string; status: string; descricao?: string; foto?: string | null; dataInicio?: string; cidade?: string }
interface ModalidadeCadastro { chave: string; nome: string; icone: string; ativa: boolean }

const newsImages = {
  futebol: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1200&q=80',
  futsal: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Marek_Kobus_Futsal_Niemcy.jpg/1280px-Marek_Kobus_Futsal_Niemcy.jpg',
  corrida_5km: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=1200&q=80',
  corrida_10km: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80',
  beach_tennis: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Nikita_Burmakin.jpg/1280px-Nikita_Burmakin.jpg',
  outros: 'https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=1200&q=80',
};

export function PublicBar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const area = user?.role === 'admin' ? '/admin' : user?.role === 'referee' ? '/arbitro' : user ? '/minha-area' : null;

  return (
    <AppBar position="sticky" elevation={0} sx={{ background: '#111827', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <Toolbar sx={{ minHeight: 72 }}>
        <Typography variant="h6" component={Link} to="/" sx={{ flexGrow: 1, color: 'inherit', textDecoration: 'none', fontWeight: 800, letterSpacing: 0.3 }}>
          Portal do Esporte
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ display: { xs: 'none', md: 'flex' } }}>
          <Button color="inherit" component={Link} to="/ranking" sx={{ textTransform: 'none' }}>Ranking</Button>
          <Button color="inherit" component={Link} to="/maiores-vencedores" sx={{ textTransform: 'none' }}>Vencedores</Button>
          {area && <Button color="inherit" component={Link} to={area} sx={{ textTransform: 'none' }}>Minha área</Button>}
          {user ? (
            <Button color="inherit" onClick={() => { logout(); nav('/'); }} sx={{ textTransform: 'none' }}>Sair</Button>
          ) : (
            <>
              <Button color="inherit" component={Link} to="/cadastro" sx={{ textTransform: 'none' }}>Cadastrar</Button>
              <Button color="inherit" component={Link} to="/login" sx={{ textTransform: 'none' }}>Entrar</Button>
            </>
          )}
        </Stack>
      </Toolbar>
    </AppBar>
  );
}

export default function PublicHome() {
  const [comps, setComps] = useState<Competicao[]>([]);
  const [modalidades, setModalidades] = useState<ModalidadeCadastro[]>([]);
  const [modalidadesCarregadas, setModalidadesCarregadas] = useState(false);
  const [config, setConfig] = useState<HomePageConfiguration>(DEFAULT_HOME_CONFIGURATION);
  const [competicoesErro, setCompeticoesErro] = useState('');
  const [configErro, setConfigErro] = useState('');
  const [noticiaAtual, setNoticiaAtual] = useState(0);
  useEffect(() => {
    api<Competicao[]>('/competicoes')
      .then(setComps)
      .catch((e) => setCompeticoesErro((e as Error).message));
  }, []);
  useEffect(() => {
    api<HomePageConfiguration>('/pagina-inicial')
      .then(setConfig)
      .catch((e) => setConfigErro((e as Error).message));
  }, []);
  useEffect(() => {
    api<ModalidadeCadastro[]>('/modalidades')
      .then((catalogo) => {
        setModalidades(catalogo.filter((modalidade) => modalidade.ativa));
        setModalidadesCarregadas(true);
      })
      .catch((e) => setCompeticoesErro((atual) => atual || (e as Error).message));
  }, []);

  const count = (m: string) => comps.filter((c) => c.modalidade === m).length;
  const modalidadeLabel = (chave: string) => modalidades.find((modalidade) => modalidade.chave === chave)?.nome ?? MODALIDADES[chave]?.label ?? 'Evento';
  const modalidadesExibidas = modalidadesCarregadas
    ? modalidades
    : Object.entries(MODALIDADES).map(([chave, item]) => ({ chave, nome: item.label, icone: item.icon, ativa: true }));
  const selectedComps = useMemo(() => {
    const byId = new Map(comps.map((competicao) => [competicao.id, competicao]));
    const selecionadas = config.featuredCompetitionIds
      .map((id) => byId.get(id))
      .filter((competicao): competicao is Competicao => Boolean(competicao));
    return selecionadas.length ? selecionadas : comps.slice(0, 4);
  }, [comps, config.featuredCompetitionIds]);
  const secaoVisivel = (key: HomeSectionKey) => config.sections.find((section) => section.key === key)?.visible ?? true;
  const ordemSecao = (key: HomeSectionKey) => config.sections.findIndex((section) => section.key === key);

  const noticias = useMemo(() => {
    const items = selectedComps.length > 0
      ? selectedComps.map((c, index) => ({
          title: `${c.nome} em destaque`,
          summary: c.descricao || `A competição de ${modalidadeLabel(c.modalidade)} reúne atletas, equipes e resultados em um calendário esportivo completo.`,
          category: modalidadeLabel(c.modalidade),
          image: c.foto || newsImages[c.modalidade as keyof typeof newsImages] || newsImages.outros,
          link: `/competicao/${c.id}`,
          tag: index === 0 ? config.featuredBadge : 'Evento',
        }))
      : [
          {
            title: 'Final de semana com grandes duelos e competições em destaque',
            summary: 'Confira os principais confrontos, a programação e os destaques do calendário esportivo desta semana.',
            category: 'Esporte',
            image: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=1200&q=80',
            link: '/ranking',
            tag: 'Destaque',
          },
          {
            title: 'Corridas e modalidades de rua movimentam a agenda do fim de semana',
            summary: 'Atletas e equipes disputam etapas importantes com foco em performance, estratégia e presença de público.',
            category: 'Corrida',
            image: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80',
            link: '/maiores-vencedores',
            tag: 'Agenda',
          },
          {
            title: 'Ranking atualizado com os melhores times e atletas da temporada',
            summary: 'Os resultados recentes influenciam a tabela e definem os jogadores em alta na competição.',
            category: 'Ranking',
            image: 'https://images.unsplash.com/photo-1547347298-4074fc3086f0?auto=format&fit=crop&w=1200&q=80',
            link: '/ranking',
            tag: 'Ranking',
          },
        ];
    return items;
  }, [config.featuredBadge, modalidades, selectedComps]);
  useEffect(() => {
    setNoticiaAtual(0);
    if (noticias.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setNoticiaAtual((atual) => (atual + 1) % noticias.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [noticias]);
  const destaqueAtual = noticias[noticiaAtual] ?? noticias[0];

  const jogos = [
    { timeA: 'Boston', timeB: 'Itabirito', categoria: 'Futsal', horario: 'Dom, 14:00', local: 'Ginásio Municipal', status: 'Ao vivo' },
    { timeA: 'Luz', timeB: 'Estrela do Norte', categoria: 'Futsal', horario: 'Dom, 16:30', local: 'Arena Cruzeiro', status: 'Final' },
    { timeA: 'Corrida 5K', timeB: 'Circuito de Rua', categoria: 'Corrida', horario: 'Sáb, 07:30', local: 'Parque Municipal', status: 'Inscrições' },
    { timeA: 'Tênis de praia', timeB: 'Duplas A', categoria: 'Tênis de praia', horario: 'Dom, 10:00', local: 'Praia Central', status: 'Aberto' },
  ];

  const destaques = selectedComps;

  return (
    <>
      <PublicBar />
      <Box sx={{ background: '#f3f4f6', minHeight: '100vh' }}>
        <Container sx={{ py: 4, display: 'flex', flexDirection: 'column' }}>
          {configErro && <Alert severity="warning">Não foi possível carregar as configurações da página inicial: {configErro}</Alert>}
          {competicoesErro && <Alert severity="warning">Não foi possível carregar as competições: {competicoesErro}</Alert>}
          {secaoVisivel('hero') && <Box sx={{ order: ordemSecao('hero') }}>
          <Box sx={{ background: '#111827', color: 'white', borderRadius: 3, overflow: 'hidden', mb: 4 }}>
            <Box sx={{ p: { xs: 2.5, md: 4 } }}>
              <Typography variant="caption" sx={{ letterSpacing: 2, opacity: 0.8, fontWeight: 700 }}>{config.heroEyebrow}</Typography>
              <Typography variant="h3" sx={{ mt: 1, fontWeight: 800, fontSize: { xs: '2.1rem', md: '3.5rem' }, lineHeight: 1.1 }}>
                {config.heroTitle}
              </Typography>
              <Typography sx={{ mt: 1.5, color: 'rgba(255,255,255,0.8)', maxWidth: 760 }}>
                {config.heroSubtitle}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 3 }}>
                <Button variant="contained" color="secondary" component={Link} to="/ranking" sx={{ textTransform: 'none', px: 3, py: 1.3, fontWeight: 700 }}>{config.heroPrimaryLabel}</Button>
                <Button variant="outlined" sx={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)', textTransform: 'none', px: 3, py: 1.3, fontWeight: 700 }} component={Link} to="/maiores-vencedores">{config.heroSecondaryLabel}</Button>
              </Stack>
            </Box>
          </Box>
          </Box>}

          {secaoVisivel('highlights') && <Box sx={{ order: ordemSecao('highlights') }}>
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid item xs={12} md={8}>
              <Paper sx={{ height: '100%', position: 'relative', overflow: 'hidden', borderRadius: 3, boxShadow: '0 16px 40px rgba(15,23,42,0.06)' }}>
                <CardActionArea component={Link} to={destaqueAtual.link} sx={{ height: '100%', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch' }}>
                  <CardMedia component="img" image={destaqueAtual.image} alt={destaqueAtual.title} sx={{ width: { xs: '100%', md: '54%' }, height: { xs: 250, md: 420 }, objectFit: 'cover' }} />
                  <CardContent sx={{ flex: 1, p: { xs: 2.5, md: 3.5 }, pb: 8, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <Chip label={destaqueAtual.tag} size="small" color="secondary" sx={{ mb: 1.5, fontWeight: 700, alignSelf: 'flex-start' }} />
                    <Typography variant="overline" color="text.secondary" fontWeight={800}>{destaqueAtual.category}</Typography>
                    <Typography variant="h4" fontWeight={800} sx={{ mb: 1, fontSize: { xs: '1.5rem', md: '2rem' } }}>{destaqueAtual.title}</Typography>
                    <Typography color="text.secondary" sx={{ fontSize: '1.05rem' }}>{destaqueAtual.summary}</Typography>
                  </CardContent>
                </CardActionArea>
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ position: 'absolute', right: 16, bottom: 12, zIndex: 2, px: 0.5, borderRadius: 99, bgcolor: 'rgba(255,255,255,0.94)' }}>
                  <IconButton aria-label="Notícia anterior" size="small" onClick={() => setNoticiaAtual((atual) => (atual - 1 + noticias.length) % noticias.length)}>
                    <ArrowBackIosNewRounded fontSize="small" />
                  </IconButton>
                  <Typography variant="caption" color="text.secondary">{noticiaAtual + 1} / {noticias.length}</Typography>
                  <IconButton aria-label="Próxima notícia" size="small" onClick={() => setNoticiaAtual((atual) => (atual + 1) % noticias.length)}>
                    <ArrowForwardIosRounded fontSize="small" />
                  </IconButton>
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 2.5, borderRadius: 3, boxShadow: '0 16px 40px rgba(15,23,42,0.06)' }}>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>{config.gamesTitle}</Typography>
                <Stack spacing={2}>
                  {jogos.map((jogo) => (
                    <Box key={jogo.timeA + jogo.horario} sx={{ border: '1px solid rgba(15,23,42,0.08)', borderRadius: 2, p: 1.5, background: '#fafafa' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#4b5563' }}>{jogo.categoria}</Typography>
                        <Chip label={jogo.status} size="small" color={jogo.status === 'Ao vivo' ? 'error' : 'default'} />
                      </Box>
                      <Typography fontWeight={800}>{jogo.timeA} x {jogo.timeB}</Typography>
                      <Typography variant="body2" color="text.secondary">{jogo.horario} · {jogo.local}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>

          <Grid container spacing={3} sx={{ mb: 4 }}>
            {noticias.slice(1).map((item) => (
              <Grid item xs={12} md={4} key={item.title}>
                <Card sx={{ height: '100%', borderRadius: 3, overflow: 'hidden' }}>
                  <CardActionArea component={Link} to={item.link} sx={{ height: '100%' }}>
                    <CardMedia component="img" height="200" image={item.image} alt={item.title} />
                    <CardContent>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>{item.category}</Typography>
                      <Typography variant="h6" fontWeight={800} sx={{ my: 1 }}>{item.title}</Typography>
                      <Typography color="text.secondary">{item.summary}</Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
          </Box>}

          {secaoVisivel('modalities') && <Box sx={{ order: ordemSecao('modalities') }}>
          <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Typography variant="h4" fontWeight={800}>{config.modalitiesTitle}</Typography>
            <Typography variant="body2" color="text.secondary">{config.modalitiesSubtitle}</Typography>
          </Box>

          <Grid container spacing={3} sx={{ mb: 4 }}>
            {modalidadesExibidas.map((modalidade) => (
              <Grid item xs={12} sm={6} md={4} key={modalidade.chave}>
                <Card sx={{ height: '100%', borderRadius: 3 }}>
                  <CardActionArea component={Link} to={`/competicoes/${modalidade.chave}`} sx={{ height: '100%' }}>
                    <CardMedia component="img" height="170" image={newsImages[modalidade.chave as keyof typeof newsImages] || newsImages.outros} alt={modalidade.nome} />
                    <CardContent>
                      <Typography variant="h6" fontWeight={800}>{modalidade.nome}</Typography>
                      <Typography color="text.secondary" sx={{ mt: 1 }}>{count(modalidade.chave)} competições em andamento</Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
          </Box>}

          {secaoVisivel('events') && <Box sx={{ order: ordemSecao('events') }}>
          <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Typography variant="h4" fontWeight={800}>{config.eventsTitle}</Typography>
            <Button component={Link} to="/competicoes/futsal" sx={{ textTransform: 'none' }}>{config.eventsButtonLabel}</Button>
          </Box>

          <Grid container spacing={3}>
            {destaques.map((c) => (
              <Grid item xs={12} md={6} key={c.id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: 3 }}>
                  <CardMedia component="img" height="180" image={c.foto || newsImages[c.modalidade as keyof typeof newsImages] || newsImages.outros} alt={c.nome} />
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1, flexWrap: 'wrap' }}>
                      <Chip label={c.status === 'ACTIVE' ? 'Inscrições abertas' : c.status === 'CLOSED' ? 'Encerrada' : 'Em breve'} color={c.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                      <Typography variant="body2" color="text.secondary">{modalidadeLabel(c.modalidade)}</Typography>
                    </Box>
                    <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>{c.nome}</Typography>
                    <Typography color="text.secondary" sx={{ mb: 2 }}>{c.descricao || 'Confira calendário, resultados e rankings da competição.'}</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {c.cidade && <Chip variant="outlined" label={c.cidade} size="small" />}
                      {c.dataInicio && <Chip variant="outlined" label={`Início ${new Date(c.dataInicio).toLocaleDateString('pt-BR')}`} size="small" />}
                    </Stack>
                  </CardContent>
                  <Box sx={{ p: 2, pt: 0 }}>
                    <Button fullWidth variant="contained" component={Link} to={`/competicao/${c.id}`} sx={{ textTransform: 'none' }}>Ver competição</Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
          </Box>}

          {secaoVisivel('cta') && <Box sx={{ order: ordemSecao('cta') }}>
          <Box sx={{ mt: 5, textAlign: 'center' }}>
            <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>{config.ctaTitle}</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>{config.ctaSubtitle}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
              <Button variant="contained" color="primary" component={Link} to="/ranking" sx={{ textTransform: 'none', px: 3 }}>{config.ctaPrimaryLabel}</Button>
              <Button variant="outlined" component={Link} to="/competicoes/futsal" sx={{ textTransform: 'none', px: 3 }}>{config.ctaSecondaryLabel}</Button>
            </Stack>
          </Box>
          </Box>}
        </Container>
      </Box>
    </>
  );
}
