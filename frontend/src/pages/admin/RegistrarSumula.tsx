import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { api } from '../../api';

type EventoTipo = 'GOL' | 'PENALTI' | 'GOL_CONTRA' | 'AMARELO' | 'VERMELHO' | 'SUBSTITUICAO' | 'OCORRENCIA';

interface Atleta {
  id: string;
  name: string;
  numeroCamisa?: number | null;
}

interface Equipe {
  id: string;
  nome: string;
  atletas: Atleta[];
}

interface Jogo {
  id: string;
  status: string;
  dataHora?: string | null;
  local?: string | null;
  competicao: { nome: string };
  categoria: { nome: string };
  equipeA?: { id: string; nome: string } | null;
  equipeB?: { id: string; nome: string } | null;
}

interface JogoDetalhe extends Jogo {
  equipeA: Equipe;
  equipeB: Equipe;
}

interface Arbitro {
  id: string;
  name: string;
  certificationLevel?: string | null;
}

interface Evento {
  id: string;
  tipo: EventoTipo;
  equipeId: string;
  atletaId: string;
  atletaEntraId: string;
  minuto: string;
  descricao: string;
}

const tipoLabel: Record<EventoTipo, string> = {
  GOL: 'Gol',
  PENALTI: 'Gol de pênalti',
  GOL_CONTRA: 'Gol contra',
  AMARELO: 'Cartão amarelo',
  VERMELHO: 'Cartão vermelho',
  SUBSTITUICAO: 'Substituição',
  OCORRENCIA: 'Ocorrência',
};

const eventoVazio = (equipeId = ''): Evento => ({
  id: '',
  tipo: 'GOL',
  equipeId,
  atletaId: '',
  atletaEntraId: '',
  minuto: '',
  descricao: '',
});

export default function RegistrarSumula({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [jogos, setJogos] = useState<Jogo[]>([]);
  const [arbitros, setArbitros] = useState<Arbitro[]>([]);
  const [jogoId, setJogoId] = useState('');
  const [jogo, setJogo] = useState<JogoDetalhe | null>(null);
  const [evento, setEvento] = useState<Evento>(eventoVazio());
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [arbitroId, setArbitroId] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [erro, setErro] = useState('');
  const [carregandoJogo, setCarregandoJogo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErro('');
    Promise.all([api<Jogo[]>('/jogos'), api<Arbitro[]>('/arbitros')])
      .then(([listaJogos, listaArbitros]) => {
        setJogos(listaJogos.filter((item) => item.status !== 'FINISHED' && item.equipeA && item.equipeB));
        setArbitros(listaArbitros);
      })
      .catch((e) => setErro((e as Error).message));
  }, [open]);

  useEffect(() => {
    if (!jogoId) {
      setJogo(null);
      return;
    }
    let active = true;
    setCarregandoJogo(true);
    setErro('');
    setJogo(null);
    api<{ jogo: JogoDetalhe; sumula: unknown }>(`/sumulas/${jogoId}`)
      .then((data) => {
        if (!active) return;
        if (data.sumula) {
          setErro('Este jogo já possui uma súmula registrada. Atualize a listagem e escolha outro jogo.');
          setJogoId('');
          return;
        }
        setJogo(data.jogo);
        setEvento(eventoVazio(data.jogo.equipeA.id));
      })
      .catch((e) => {
        if (active) setErro((e as Error).message);
      })
      .finally(() => {
        if (active) setCarregandoJogo(false);
      });
    return () => { active = false; };
  }, [jogoId]);

  const equipes = useMemo(() => jogo ? [jogo.equipeA, jogo.equipeB] : [], [jogo]);
  const equipeEvento = equipes.find((equipe) => equipe.id === evento.equipeId) ?? equipes[0];
  const atletasEvento = equipeEvento?.atletas ?? [];
  const atletasMap = useMemo(() => {
    const map = new Map<string, { atleta: Atleta; equipe: Equipe }>();
    equipes.forEach((equipe) => equipe.atletas.forEach((atleta) => map.set(atleta.id, { atleta, equipe })));
    return map;
  }, [equipes]);

  const placar = useMemo(() => {
    if (!jogo) return { a: 0, b: 0 };
    return eventos.reduce((total, item) => {
      if (!['GOL', 'PENALTI', 'GOL_CONTRA'].includes(item.tipo)) return total;
      const equipeDoAtleta = atletasMap.get(item.atletaId)?.equipe.id;
      if (!equipeDoAtleta) return total;
      const golContra = item.tipo === 'GOL_CONTRA';
      const marcouA = (equipeDoAtleta === jogo.equipeA.id) !== golContra;
      if (marcouA) total.a += 1;
      else total.b += 1;
      return total;
    }, { a: 0, b: 0 });
  }, [atletasMap, eventos, jogo]);

  const alterarTipo = (tipo: EventoTipo) => {
    setEvento((anterior) => ({ ...anterior, tipo, atletaId: '', atletaEntraId: '', descricao: '' }));
  };

  const adicionarEvento = () => {
    setErro('');
    const minuto = Number(evento.minuto);
    if (!Number.isInteger(minuto) || minuto < 0 || minuto > 120) {
      setErro('Informe o minuto do evento entre 0 e 120.');
      return;
    }
    if (evento.tipo === 'OCORRENCIA') {
      if (!evento.descricao.trim()) {
        setErro('Descreva a ocorrência antes de adicioná-la.');
        return;
      }
    } else if (!evento.atletaId) {
      setErro('Selecione o atleta relacionado ao evento.');
      return;
    }
    if (evento.tipo === 'SUBSTITUICAO' && (!evento.atletaEntraId || evento.atletaEntraId === evento.atletaId)) {
      setErro('Selecione quem sai e quem entra na substituição.');
      return;
    }

    setEventos((atuais) => [...atuais, { ...evento, id: `${Date.now()}-${atuais.length}` }]);
    setEvento(eventoVazio(equipeEvento?.id ?? ''));
  };

  const removerEvento = (id: string) => setEventos((atuais) => atuais.filter((item) => item.id !== id));

  const salvar = async () => {
    if (!jogo) {
      setErro('Selecione um jogo antes de registrar a súmula.');
      return;
    }
    setErro('');
    setSalvando(true);
    try {
      await api(`/sumulas/${jogo.id}/cadastrar`, {
        method: 'POST',
        body: JSON.stringify({
          arbitroId: arbitroId || null,
          observacoes,
          gols: eventos.filter((item) => ['GOL', 'PENALTI', 'GOL_CONTRA'].includes(item.tipo)).map((item) => ({
            atletaId: item.atletaId,
            minuto: Number(item.minuto),
            tipo: item.tipo === 'GOL_CONTRA' ? 'OWN' : item.tipo === 'PENALTI' ? 'PENALTY' : 'NORMAL',
          })),
          cartoes: eventos.filter((item) => ['AMARELO', 'VERMELHO'].includes(item.tipo)).map((item) => ({
            atletaId: item.atletaId,
            minuto: Number(item.minuto),
            tipo: item.tipo,
          })),
          substituicoes: eventos.filter((item) => item.tipo === 'SUBSTITUICAO').map((item) => ({
            atletaSaiuId: item.atletaId,
            atletaEntraId: item.atletaEntraId,
            minuto: Number(item.minuto),
          })),
          ocorrencias: eventos.filter((item) => item.tipo === 'OCORRENCIA').map((item) => ({
            descricao: item.descricao.trim(),
            minuto: Number(item.minuto),
          })),
        }),
      });
      onSaved();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const nomeAtleta = (id: string) => {
    const item = atletasMap.get(id);
    return item ? `${item.equipe.nome} · ${item.atleta.numeroCamisa ?? '—'} ${item.atleta.name}` : '';
  };

  return (
    <Dialog open={open} onClose={() => !salvando && onClose()} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
        Registrar súmula
        <Typography variant="body2" color="text.secondary">Selecione o jogo e adicione gols, cartões, substituições e ocorrências.</Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          {erro && <Alert severity="error" onClose={() => setErro('')}>{erro}</Alert>}
          <TextField
            select
            label="Jogo"
            value={jogoId}
            onChange={(event) => {
              setJogoId(event.target.value);
              setEventos([]);
              setObservacoes('');
              setArbitroId('');
            }}
            disabled={salvando}
            helperText="Apenas partidas sem súmula finalizada são exibidas."
          >
            {jogos.map((item) => (
              <MenuItem key={item.id} value={item.id}>
                {item.competicao.nome} · {item.categoria.nome} — {item.equipeA?.nome} x {item.equipeB?.nome}
                {item.dataHora ? ` · ${new Date(item.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
              </MenuItem>
            ))}
            {jogos.length === 0 && <MenuItem disabled value="">Não há jogos disponíveis para súmula</MenuItem>}
          </TextField>

          {carregandoJogo && <Typography color="text.secondary">Carregando informações das equipes…</Typography>}
          {jogo && (
            <>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: '#f8fafc' }}>
                <Typography variant="caption" color="text.secondary">{jogo.competicao.nome} · {jogo.categoria.nome}</Typography>
                <Stack direction="row" spacing={2} alignItems="center" justifyContent="center" sx={{ py: 1.5 }}>
                  <Box sx={{ flex: 1, textAlign: 'right' }}>
                    <Typography fontWeight={800}>{jogo.equipeA.nome}</Typography>
                    <Typography variant="caption" color="text.secondary">{jogo.equipeA.atletas.length} atletas cadastrados</Typography>
                  </Box>
                  <Typography variant="h4" fontWeight={900}>{placar.a} × {placar.b}</Typography>
                  <Box sx={{ flex: 1 }}>
                    <Typography fontWeight={800}>{jogo.equipeB.nome}</Typography>
                    <Typography variant="caption" color="text.secondary">{jogo.equipeB.atletas.length} atletas cadastrados</Typography>
                  </Box>
                </Stack>
                {(!jogo.equipeA.atletas.length || !jogo.equipeB.atletas.length) && (
                  <Alert severity="warning">Cadastre os atletas das duas equipes para registrar gols, cartões e substituições.</Alert>
                )}
              </Paper>

              <Box>
                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>Adicionar evento da partida</Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="flex-start">
                  <TextField select size="small" label="Evento" value={evento.tipo} onChange={(e) => alterarTipo(e.target.value as EventoTipo)} sx={{ minWidth: { sm: 175 } }}>
                    {Object.entries(tipoLabel).map(([tipo, label]) => <MenuItem key={tipo} value={tipo}>{label}</MenuItem>)}
                  </TextField>
                  {evento.tipo !== 'OCORRENCIA' && (
                    <>
                      <TextField
                        select size="small" label="Equipe" value={evento.equipeId || equipeEvento?.id || ''}
                        onChange={(e) => setEvento({ ...evento, equipeId: e.target.value, atletaId: '', atletaEntraId: '' })}
                        sx={{ minWidth: { sm: 150 } }}
                      >
                        {equipes.map((equipe) => <MenuItem key={equipe.id} value={equipe.id}>{equipe.nome}</MenuItem>)}
                      </TextField>
                      <TextField
                        select size="small" label={evento.tipo === 'SUBSTITUICAO' ? 'Atleta que sai' : 'Atleta'}
                        value={evento.atletaId}
                        onChange={(e) => setEvento({ ...evento, atletaId: e.target.value })}
                        sx={{ minWidth: { sm: 190 }, flex: 1 }}
                      >
                        {atletasEvento.map((atleta) => (
                          <MenuItem key={atleta.id} value={atleta.id}>{atleta.numeroCamisa ?? '—'} · {atleta.name}</MenuItem>
                        ))}
                      </TextField>
                      {evento.tipo === 'SUBSTITUICAO' && (
                        <TextField
                          select size="small" label="Atleta que entra"
                          value={evento.atletaEntraId}
                          onChange={(e) => setEvento({ ...evento, atletaEntraId: e.target.value })}
                          sx={{ minWidth: { sm: 190 }, flex: 1 }}
                        >
                          {atletasEvento.filter((atleta) => atleta.id !== evento.atletaId).map((atleta) => (
                            <MenuItem key={atleta.id} value={atleta.id}>{atleta.numeroCamisa ?? '—'} · {atleta.name}</MenuItem>
                          ))}
                        </TextField>
                      )}
                    </>
                  )}
                  {evento.tipo === 'OCORRENCIA' && (
                    <TextField size="small" label="Descrição da ocorrência" value={evento.descricao} onChange={(e) => setEvento({ ...evento, descricao: e.target.value })} sx={{ flex: 1 }} />
                  )}
                  <TextField
                    size="small" label="Minuto" type="number" value={evento.minuto}
                    onChange={(e) => setEvento({ ...evento, minuto: e.target.value })}
                    inputProps={{ min: 0, max: 120 }}
                    sx={{ width: { xs: '100%', sm: 105 } }}
                  />
                  <Button variant="contained" onClick={adicionarEvento} sx={{ minHeight: 40, textTransform: 'none', whiteSpace: 'nowrap' }}>Adicionar</Button>
                </Stack>
              </Box>

              <Box>
                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>Eventos registrados ({eventos.length})</Typography>
                {eventos.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">Adicione os eventos da partida acima. Se não houver eventos, registre apenas as observações e finalize.</Typography>
                ) : (
                  <Stack spacing={1}>
                    {eventos.map((item) => (
                      <Paper key={item.id} variant="outlined" sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar sx={{ width: 34, height: 34, bgcolor: '#f1f5f9', color: '#334155', fontSize: 12, fontWeight: 800 }}>
                            {item.minuto}'
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography fontWeight={700}>{tipoLabel[item.tipo]}</Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>
                              {item.tipo === 'OCORRENCIA'
                                ? item.descricao
                                : item.tipo === 'SUBSTITUICAO'
                                  ? `${nomeAtleta(item.atletaId)} → ${nomeAtleta(item.atletaEntraId)}`
                                  : nomeAtleta(item.atletaId)}
                            </Typography>
                          </Box>
                          {['GOL', 'PENALTI', 'GOL_CONTRA'].includes(item.tipo) && <Chip size="small" color="success" label="Gol" />}
                          <IconButton size="small" aria-label="Remover evento" onClick={() => removerEvento(item.id)}><DeleteOutlineRounded fontSize="small" /></IconButton>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </Box>

              <TextField select label="Árbitro responsável (opcional)" value={arbitroId} onChange={(e) => setArbitroId(e.target.value)}>
                <MenuItem value="">Não informado</MenuItem>
                {arbitros.map((arbitro) => (
                  <MenuItem key={arbitro.id} value={arbitro.id}>
                    {arbitro.name}{arbitro.certificationLevel ? ` · ${arbitro.certificationLevel}` : ''}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Observações da arbitragem"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                multiline
                minRows={2}
                placeholder="Descreva observações relevantes sobre a partida."
              />
              <Alert severity="info">
                Ao salvar, o jogo será marcado como finalizado e o resultado será calculado automaticamente pelos gols registrados.
              </Alert>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={salvando}>Cancelar</Button>
        <Button variant="contained" onClick={salvar} disabled={!jogo || salvando || carregandoJogo}>
          {salvando ? 'Salvando…' : 'Finalizar e salvar súmula'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
