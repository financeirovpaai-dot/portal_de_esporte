import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, IconButton, Paper, Stack, TextField, Typography,
} from '@mui/material';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import SaveRounded from '@mui/icons-material/SaveRounded';
import { api, MODALIDADES } from '../../api';
import {
  DEFAULT_HOME_CONFIGURATION, HomePageConfiguration, HOME_SECTIONS, HomeSectionKey,
} from '../../homeConfiguration';

interface CompetitionOption {
  id: string;
  nome: string;
  modalidade: string;
}
interface ModalidadeOption { chave: string; nome: string; icone: string; ativa: boolean }

type TextFieldKey = Exclude<keyof HomePageConfiguration, 'featuredCompetitionIds' | 'sections'>;

const textFields: Array<{ key: TextFieldKey; label: string; multiline?: boolean }> = [
  { key: 'heroEyebrow', label: 'Identificação do banner' },
  { key: 'heroTitle', label: 'Título principal' },
  { key: 'heroSubtitle', label: 'Texto do banner', multiline: true },
  { key: 'heroPrimaryLabel', label: 'Botão principal do banner' },
  { key: 'heroSecondaryLabel', label: 'Botão secundário do banner' },
  { key: 'featuredBadge', label: 'Etiqueta do destaque principal' },
  { key: 'gamesTitle', label: 'Título do quadro de jogos' },
  { key: 'modalitiesTitle', label: 'Título da seção de modalidades' },
  { key: 'modalitiesSubtitle', label: 'Texto da seção de modalidades' },
  { key: 'eventsTitle', label: 'Título dos eventos em destaque' },
  { key: 'eventsButtonLabel', label: 'Botão dos eventos em destaque' },
  { key: 'ctaTitle', label: 'Título da chamada final' },
  { key: 'ctaSubtitle', label: 'Texto da chamada final', multiline: true },
  { key: 'ctaPrimaryLabel', label: 'Botão principal da chamada final' },
  { key: 'ctaSecondaryLabel', label: 'Botão secundário da chamada final' },
];

const textLimits: Record<TextFieldKey, number> = {
  heroEyebrow: 80,
  heroTitle: 180,
  heroSubtitle: 500,
  heroPrimaryLabel: 50,
  heroSecondaryLabel: 50,
  featuredBadge: 40,
  gamesTitle: 80,
  modalitiesTitle: 80,
  modalitiesSubtitle: 180,
  eventsTitle: 80,
  eventsButtonLabel: 50,
  ctaTitle: 120,
  ctaSubtitle: 300,
  ctaPrimaryLabel: 50,
  ctaSecondaryLabel: 50,
};

export default function PaginaInicial() {
  const [config, setConfig] = useState(DEFAULT_HOME_CONFIGURATION);
  const [competicoes, setCompeticoes] = useState<CompetitionOption[]>([]);
  const [modalidades, setModalidades] = useState<ModalidadeOption[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [carregado, setCarregado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    Promise.all([
      api<HomePageConfiguration>('/pagina-inicial'),
      api<CompetitionOption[]>('/competicoes'),
      api<ModalidadeOption[]>('/modalidades'),
    ]).then(([configuracao, lista, catalogo]) => {
      setConfig(configuracao);
      setCompeticoes(lista);
      setModalidades(catalogo);
      setCarregado(true);
    }).catch((e) => {
      setErro((e as Error).message);
    }).finally(() => setCarregando(false));
  }, []);

  const competicoesPorId = useMemo(
    () => new Map(competicoes.map((competicao) => [competicao.id, competicao])),
    [competicoes],
  );
  const selecionadas = config.featuredCompetitionIds
    .map((id) => competicoesPorId.get(id))
    .filter((competicao): competicao is CompetitionOption => Boolean(competicao));
  const modalidadeLabel = (chave: string) => modalidades.find((modalidade) => modalidade.chave === chave)?.nome ?? MODALIDADES[chave]?.label ?? chave;

  const alterarTexto = (key: TextFieldKey, value: string) => {
    setConfig((atual) => ({ ...atual, [key]: value }));
    setSucesso('');
  };

  const alterarVisibilidade = (key: HomeSectionKey, visible: boolean) => {
    setConfig((atual) => ({
      ...atual,
      sections: atual.sections.map((section) => section.key === key ? { ...section, visible } : section),
    }));
    setSucesso('');
  };

  const moverSecao = (index: number, offset: -1 | 1) => {
    const destino = index + offset;
    if (destino < 0 || destino >= config.sections.length) return;
    setConfig((atual) => {
      const sections = [...atual.sections];
      [sections[index], sections[destino]] = [sections[destino], sections[index]];
      return { ...atual, sections };
    });
    setSucesso('');
  };

  const alternarCompeticao = (id: string, marcada: boolean) => {
    setConfig((atual) => ({
      ...atual,
      featuredCompetitionIds: marcada
        ? [...atual.featuredCompetitionIds, id]
        : atual.featuredCompetitionIds.filter((item) => item !== id),
    }));
    setSucesso('');
  };

  const moverCompeticao = (index: number, offset: -1 | 1) => {
    const destino = index + offset;
    if (destino < 0 || destino >= config.featuredCompetitionIds.length) return;
    setConfig((atual) => {
      const featuredCompetitionIds = [...atual.featuredCompetitionIds];
      [featuredCompetitionIds[index], featuredCompetitionIds[destino]] =
        [featuredCompetitionIds[destino], featuredCompetitionIds[index]];
      return { ...atual, featuredCompetitionIds };
    });
    setSucesso('');
  };

  const salvar = async () => {
    setErro('');
    setSucesso('');
    setSalvando(true);
    try {
      const atualizado = await api<HomePageConfiguration>('/pagina-inicial', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig(atualizado);
      setSucesso('Configuração da página inicial salva.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  if (carregando) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>CONTEÚDO DO PORTAL</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Página inicial</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>Edite os textos, selecione os eventos e organize as seções públicas.</Typography>
        </Box>
        <Button variant="contained" onClick={salvar} disabled={salvando || !carregado} startIcon={<SaveRounded />} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
          {salvando ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </Box>

      {erro && <Alert severity="error">{erro}</Alert>}
      {sucesso && <Alert severity="success">{sucesso}</Alert>}

      <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Textos da página</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {textFields.map(({ key, label, multiline }) => (
            <TextField
              key={key}
              label={label}
              value={config[key]}
              onChange={(event) => alterarTexto(key, event.target.value)}
              inputProps={{ maxLength: textLimits[key] }}
              multiline={multiline}
              minRows={multiline ? 2 : undefined}
              fullWidth
            />
          ))}
        </Box>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={800}>Seções da página</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Desmarque para ocultar uma seção. Use as setas para mudar a ordem.
        </Typography>
        <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />}>
          {config.sections.map((section, index) => {
            const definition = HOME_SECTIONS.find(({ key }) => key === section.key);
            return (
              <Box key={section.key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 0.5, gap: 1 }}>
                <FormControlLabel
                  control={<Checkbox checked={section.visible} onChange={(event) => alterarVisibilidade(section.key, event.target.checked)} />}
                  label={definition?.label ?? section.key}
                  sx={{ flex: 1 }}
                />
                <Stack direction="row">
                  <IconButton aria-label={`Mover ${definition?.label ?? section.key} para cima`} onClick={() => moverSecao(index, -1)} disabled={index === 0}>
                    <ArrowUpwardRounded />
                  </IconButton>
                  <IconButton aria-label={`Mover ${definition?.label ?? section.key} para baixo`} onClick={() => moverSecao(index, 1)} disabled={index === config.sections.length - 1}>
                    <ArrowDownwardRounded />
                  </IconButton>
                </Stack>
              </Box>
            );
          })}
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={800}>Competições em destaque</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Selecione e ordene as competições que aparecem nos destaques. Se nenhuma for selecionada, a página usa as quatro primeiras competições.
        </Typography>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Ordem de exibição ({selecionadas.length}/20)</Typography>
        {selecionadas.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Nenhuma seleção manual.</Typography>
        ) : (
          <Stack sx={{ mb: 2 }}>
            {selecionadas.map((competicao, index) => (
              <Box key={competicao.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', py: 0.5 }}>
                <Typography>{index + 1}. {competicao.nome} · {modalidadeLabel(competicao.modalidade)}</Typography>
                <Stack direction="row">
                  <IconButton aria-label={`Mover ${competicao.nome} para cima`} onClick={() => moverCompeticao(index, -1)} disabled={index === 0}>
                    <ArrowUpwardRounded />
                  </IconButton>
                  <IconButton aria-label={`Mover ${competicao.nome} para baixo`} onClick={() => moverCompeticao(index, 1)} disabled={index === selecionadas.length - 1}>
                    <ArrowDownwardRounded />
                  </IconButton>
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
        {competicoes.length === 0 ? (
          <Typography color="text.secondary">Cadastre uma competição para poder selecioná-la.</Typography>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
            {competicoes.map((competicao) => (
              <FormControlLabel
                key={competicao.id}
                control={(
                  <Checkbox
                    checked={config.featuredCompetitionIds.includes(competicao.id)}
                    disabled={!config.featuredCompetitionIds.includes(competicao.id) && config.featuredCompetitionIds.length >= 20}
                    onChange={(event) => alternarCompeticao(competicao.id, event.target.checked)}
                  />
                )}
                label={`${competicao.nome} · ${modalidadeLabel(competicao.modalidade)}`}
              />
            ))}
          </Box>
        )}
      </Paper>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={salvar} disabled={salvando || !carregado} startIcon={<SaveRounded />} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
          {salvando ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </Box>
    </Stack>
  );
}
