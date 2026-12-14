import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert, AppBar, Box, Button, Card, CardContent, Chip, Container, Divider, MenuItem, Stack, TextField, Toolbar, Typography,
} from '@mui/material';
import { api } from '../../api';
import { useAuth } from '../../auth';

interface Atleta { id: string; name: string; numeroCamisa?: number }
interface Time { id: string; nome: string; atletas: Atleta[] }
interface Escala {
  id: string; resposta: 'PENDENTE' | 'ACEITO' | 'RECUSADO';
  jogo: { id: string; dataHora?: string; local?: string; equipeA?: { nome: string }; equipeB?: { nome: string }; competicao: { nome: string }; categoria: { nome: string } };
}
type Tipo = 'GOL' | 'GOL_CONTRA' | 'AMARELO' | 'VERMELHO' | 'SUBSTITUICAO' | 'OCORRENCIA';
interface Evento { tipo: Tipo; atletaId?: string; entraId?: string; descricao?: string; minuto: number }

const TIPOS: [Tipo, string][] = [
  ['GOL', 'Gol'], ['GOL_CONTRA', 'Gol contra'], ['AMARELO', 'Cartão amarelo'], ['VERMELHO', 'Cartão vermelho'],
  ['SUBSTITUICAO', 'Substituição'], ['OCORRENCIA', 'Ocorrência'],
];

function Sumula({ jogoId }: { jogoId: string }) {
  const [data, setData] = useState<any>(null);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [tipo, setTipo] = useState<Tipo>('GOL');
  const [timeId, setTimeId] = useState('');
  const [atletaId, setAtletaId] = useState('');
  const [entraId, setEntraId] = useState('');
  const [descricao, setDescricao] = useState('');
  const [minuto, setMinuto] = useState('');
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const load = () => api(`/sumulas/${jogoId}`).then((d) => { setData(d); setTimeId((t) => t || d.jogo.equipeA.id); }).catch((e) => setErro(e.message));
  useEffect(() => { load(); }, [jogoId]);
  if (!data) return erro ? <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert> : null;

  const { jogo, sumula, resultado } = data;
  const times: Time[] = [jogo.equipeA, jogo.equipeB];
  const time = times.find((t) => t.id === timeId) ?? times[0];
  const todos: Atleta[] = times.flatMap((t) => t.atletas);
  const nome = (id?: string) => { const a = todos.find((x) => x.id === id); return a ? `${a.numeroCamisa ?? ''} ${a.name}`.trim() : '?'; };
  const timeDoAtleta = (id?: string) => times.find((t) => t.atletas.some((a) => a.id === id));

  const placar = (t: Time) => eventos.filter((e) => {
    if (e.tipo !== 'GOL' && e.tipo !== 'GOL_CONTRA') return false;
    const dono = timeDoAtleta(e.atletaId);
    return (e.tipo === 'GOL') === (dono?.id === t.id);
  }).length;

  const add = () => {
    setErro('');
    const m = Number(minuto);
    if (!Number.isInteger(m) || m < 0 || m > 120) return setErro('Informe um minuto entre 0 e 120.');
    if (tipo === 'OCORRENCIA') {
      if (!descricao.trim()) return setErro('Descreva a ocorrência.');
      setEventos([...eventos, { tipo, descricao: descricao.trim(), minuto: m }]);
      setDescricao('');
    } else {
      if (!atletaId) return setErro('Selecione o atleta.');
      if (tipo === 'SUBSTITUICAO' && (!entraId || entraId === atletaId)) return setErro('Selecione o atleta que entra (diferente do que sai).');
      setEventos([...eventos, { tipo, atletaId, entraId: tipo === 'SUBSTITUICAO' ? entraId : undefined, minuto: m }]);
    }
    setMinuto('');
  };

  const finalizar = async () => {
    setErro('');
    setEnviando(true);
    try {
      await api(`/sumulas/${jogoId}/finalizar`, {
        method: 'POST',
        body: JSON.stringify({
          observacoes: obs,
          gols: eventos.filter((e) => e.tipo === 'GOL' || e.tipo === 'GOL_CONTRA').map((e) => ({ atletaId: e.atletaId, minuto: e.minuto, tipo: e.tipo === 'GOL' ? 'NORMAL' : 'OWN' })),
          cartoes: eventos.filter((e) => e.tipo === 'AMARELO' || e.tipo === 'VERMELHO').map((e) => ({ atletaId: e.atletaId, minuto: e.minuto, tipo: e.tipo })),
          substituicoes: eventos.filter((e) => e.tipo === 'SUBSTITUICAO').map((e) => ({ atletaSaiuId: e.atletaId, atletaEntraId: e.entraId, minuto: e.minuto })),
          ocorrencias: eventos.filter((e) => e.tipo === 'OCORRENCIA').map((e) => ({ descricao: e.descricao, minuto: e.minuto })),
        }),
      });
      await load();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  // Súmula já finalizada: somente leitura.
  if (sumula?.encerradoEm) {
    const linhas = [
      ...sumula.gols.map((g: any) => ({ m: g.minuto, t: `${g.tipo === 'OWN' ? 'Gol contra' : 'Gol'} — ${g.atleta.name}` })),
      ...sumula.cartoes.map((c: any) => ({ m: c.minuto, t: `Cartão ${c.tipo === 'AMARELO' ? 'amarelo' : 'vermelho'} — ${c.atleta.name}` })),
      ...sumula.substituicoes.map((s: any) => ({ m: s.minuto, t: `Substituição — sai ${s.atletaSaiu.name}, entra ${s.atletaEntra.name}` })),
      ...sumula.ocorrencias.map((o: any) => ({ m: o.minuto ?? 0, t: `Ocorrência — ${o.descricao}` })),
    ].sort((a, b) => a.m - b.m);
    return (
      <Card variant="outlined" sx={{ mt: 2 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={700}>Súmula finalizada</Typography>
          <Typography variant="h4" textAlign="center" sx={{ my: 2 }}>
            {jogo.equipeA.nome} <b>{resultado?.placarA}</b> × <b>{resultado?.placarB}</b> {jogo.equipeB.nome}
          </Typography>
          <Stack spacing={0.5}>{linhas.map((l, i) => <Typography key={i} variant="body2">{l.m}' — {l.t}</Typography>)}</Stack>
          {sumula.observacoes && <Typography sx={{ mt: 2 }}><b>Observações:</b> {sumula.observacoes}</Typography>}
          <Alert severity="success" sx={{ mt: 2 }}>Enviada ao painel administrativo em {new Date(sumula.encerradoEm).toLocaleString('pt-BR')}.</Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="outlined" sx={{ mt: 2 }}>
      <CardContent>
        <Typography variant="h6" fontWeight={700}>Súmula digital</Typography>
        <Typography variant="h4" textAlign="center" sx={{ my: 2 }}>
          {times[0].nome} <b>{placar(times[0])}</b> × <b>{placar(times[1])}</b> {times[1].nome}
        </Typography>
        {erro && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
          <TextField select size="small" label="Evento" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} sx={{ minWidth: 170 }}>
            {TIPOS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </TextField>
          {tipo !== 'OCORRENCIA' && (
            <>
              <TextField select size="small" label="Equipe" value={time.id} onChange={(e) => { setTimeId(e.target.value); setAtletaId(''); setEntraId(''); }} sx={{ minWidth: 130 }}>
                {times.map((t) => <MenuItem key={t.id} value={t.id}>{t.nome}</MenuItem>)}
              </TextField>
              <TextField select size="small" label={tipo === 'SUBSTITUICAO' ? 'Sai' : 'Atleta'} value={atletaId} onChange={(e) => setAtletaId(e.target.value)} sx={{ minWidth: 190 }}>
                {time.atletas.map((a) => <MenuItem key={a.id} value={a.id}>{a.numeroCamisa} — {a.name}</MenuItem>)}
              </TextField>
            </>
          )}
          {tipo === 'SUBSTITUICAO' && (
            <TextField select size="small" label="Entra" value={entraId} onChange={(e) => setEntraId(e.target.value)} sx={{ minWidth: 190 }}>
              {time.atletas.map((a) => <MenuItem key={a.id} value={a.id}>{a.numeroCamisa} — {a.name}</MenuItem>)}
            </TextField>
          )}
          {tipo === 'OCORRENCIA' && <TextField size="small" label="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} sx={{ flexGrow: 1 }} />}
          <TextField size="small" label="Minuto" value={minuto} onChange={(e) => setMinuto(e.target.value)} sx={{ width: 90 }} />
          <Button variant="outlined" onClick={add}>Adicionar</Button>
        </Stack>
        <Stack spacing={0.5}>
          {eventos.map((e, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" sx={{ flexGrow: 1 }}>
                {e.minuto}' — {TIPOS.find(([v]) => v === e.tipo)?.[1]} — {e.tipo === 'OCORRENCIA' ? e.descricao : e.tipo === 'SUBSTITUICAO' ? `sai ${nome(e.atletaId)}, entra ${nome(e.entraId)}` : nome(e.atletaId)}
              </Typography>
              <Button size="small" color="error" onClick={() => setEventos(eventos.filter((_, j) => j !== i))}>remover</Button>
            </Box>
          ))}
        </Stack>
        <TextField fullWidth multiline minRows={2} label="Observações da arbitragem" value={obs} onChange={(e) => setObs(e.target.value)} sx={{ mt: 2 }} />
        <Button variant="contained" color="secondary" sx={{ mt: 2 }} disabled={enviando} onClick={finalizar}>FINALIZAR SÚMULA</Button>
        <Typography variant="caption" display="block" sx={{ mt: 1 }} color="text.secondary">Após finalizar, a súmula não pode ser alterada.</Typography>
      </CardContent>
    </Card>
  );
}

export default function RefereeArea() {
  const { logout, user } = useAuth();
  const nav = useNavigate();
  const [escalas, setEscalas] = useState<Escala[]>([]);
  const [err, setErr] = useState('');

  const load = () => api<Escala[]>('/escalas/minhas').then(setEscalas).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const responder = async (id: string, acao: 'accept' | 'reject') => {
    await api(`/escalas/${id}/${acao}`, { method: 'POST', body: '{}' });
    load();
  };

  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700 }}>🟨 Área do Árbitro</Typography>
          <Typography variant="body2" sx={{ mr: 2 }}>{user?.email}</Typography>
          <Button color="inherit" component={Link} to="/">Portal</Button>
          <Button color="inherit" onClick={() => { logout(); nav('/login'); }}>Sair</Button>
        </Toolbar>
      </AppBar>
      <Container sx={{ py: 4 }}>
        <Typography variant="h4" fontWeight={800} gutterBottom>Escalas</Typography>
        {err && <Alert severity="error">{err}</Alert>}
        {escalas.length === 0 && !err && <Typography color="text.secondary">Nenhuma escala atribuída.</Typography>}
        {escalas.map((e) => (
          <Card key={e.id} sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
                <Typography variant="overline" sx={{ flexGrow: 1 }}>Próximo jogo</Typography>
                <Chip label={e.resposta} color={e.resposta === 'ACEITO' ? 'success' : e.resposta === 'RECUSADO' ? 'error' : 'warning'} />
              </Box>
              <Typography>Competição: <b>{e.jogo.competicao.nome}</b></Typography>
              <Typography>Categoria: <b>{e.jogo.categoria.nome}</b></Typography>
              <Typography>Jogo: <b>{e.jogo.equipeA?.nome} x {e.jogo.equipeB?.nome}</b></Typography>
              <Typography>
                Data: <b>{e.jogo.dataHora && new Date(e.jogo.dataHora).toLocaleDateString('pt-BR')}</b> — Horário:{' '}
                <b>{e.jogo.dataHora && new Date(e.jogo.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b>
              </Typography>
              <Typography>Local: <b>{e.jogo.local}</b></Typography>
              <Typography>Função: <b>Árbitro</b></Typography>
              {e.resposta === 'PENDENTE' && (
                <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                  <Button variant="contained" onClick={() => responder(e.id, 'accept')}>ACEITAR ESCALA</Button>
                  <Button variant="outlined" color="error" onClick={() => responder(e.id, 'reject')}>RECUSAR</Button>
                </Stack>
              )}
              {e.resposta === 'ACEITO' && (<><Divider sx={{ my: 2 }} /><Sumula jogoId={e.jogo.id} /></>)}
            </CardContent>
          </Card>
        ))}
      </Container>
    </>
  );
}
