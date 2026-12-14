import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Grid, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import ForwardToInboxRounded from '@mui/icons-material/ForwardToInboxRounded';
import { api } from '../../api';
import { escalaChip } from './Jogos';
import FormDialog from '../../components/FormDialog';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';

interface Arbitro {
  id: string;
  name: string;
  email?: string;
  mustChangePassword: boolean;
  activationExpiresAt: string | null;
  certificationLevel?: string | null;
  contact?: string | null;
  available: boolean;
}

const arbitroVazio = { name: '', email: '', certificationLevel: '', contact: '' };

export default function Arbitragem() {
  const [arbitros, setArbitros] = useState<Arbitro[]>([]);
  const [jogos, setJogos] = useState<any[]>([]);
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState(arbitroVazio);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [reenviandoId, setReenviandoId] = useState<string | null>(null);

  const loadArbitros = async () => {
    try {
      setArbitros(await api<Arbitro[]>('/arbitros'));
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  useEffect(() => {
    loadArbitros();
    api<any[]>('/jogos').then(setJogos).catch((e) => setErro((e as Error).message));
  }, []);

  const semArbitro = jogos.filter((j) => j.status !== 'FINISHED' && !j.escalas?.length);
  const aguardando = jogos.filter((j) => j.escalas?.[0]?.resposta === 'PENDENTE');
  const escalados = (id: string) => jogos.filter((j) => j.escalas?.some((e: any) => e.arbitro.id === id && e.resposta !== 'RECUSADO')).length;

  const salvarArbitro = async () => {
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      await api('/arbitros', { method: 'POST', body: JSON.stringify(f) });
      setAberto(false);
      setF(arbitroVazio);
      await loadArbitros();
      setMensagem('Convite de ativação enviado por e-mail.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const reenviarConvite = async (arbitro: Arbitro) => {
    setErro('');
    setMensagem('');
    setReenviandoId(arbitro.id);
    try {
      await api(`/arbitros/${arbitro.id}/convite`, { method: 'POST', body: '{}' });
      await loadArbitros();
      setMensagem(`Convite reenviado para ${arbitro.email}.`);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setReenviandoId(null);
    }
  };

  const arbitroColumns = useMemo<AdminTableColumn<Arbitro>[]>(() => [
    { id: 'name', label: 'Nome', value: (arbitro) => arbitro.name },
    { id: 'email', label: 'E-mail', value: (arbitro) => arbitro.email },
    {
      id: 'acesso',
      label: 'Acesso',
      value: (arbitro) => arbitro.mustChangePassword ? 'Convite pendente' : 'Ativo',
      sortable: false,
      render: (arbitro) => arbitro.mustChangePassword
        ? <Tooltip title={reenviandoId === arbitro.id ? 'Enviando convite…' : 'Reenviar convite'}>
          <span><IconButton aria-label={`Reenviar convite para ${arbitro.email ?? arbitro.name}`} size="small" onClick={() => reenviarConvite(arbitro)} disabled={reenviandoId === arbitro.id}><ForwardToInboxRounded fontSize="small" /></IconButton></span>
        </Tooltip>
        : <Chip size="small" label="Ativo" color="success" />,
    },
    { id: 'certificationLevel', label: 'Nível', value: (arbitro) => arbitro.certificationLevel },
    { id: 'contact', label: 'Contato', value: (arbitro) => arbitro.contact },
    {
      id: 'available',
      label: 'Disponibilidade',
      value: (arbitro) => arbitro.available ? 'Disponível' : 'Indisponível',
      filterOptions: [
        { value: 'Disponível', label: 'Disponíveis' },
        { value: 'Indisponível', label: 'Indisponíveis' },
      ],
      render: (arbitro) => <Chip size="small" label={arbitro.available ? 'Disponível' : 'Indisponível'} color={arbitro.available ? 'success' : 'default'} />,
    },
    { id: 'escalados', label: 'Jogos escalados', value: (arbitro) => escalados(arbitro.id), align: 'right' },
  ], [jogos, reenviandoId]);

  const jogoColumns = useMemo<AdminTableColumn<any>[]>(() => [
    {
      id: 'dataHora', label: 'Data', value: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).getTime() : 0,
      searchValue: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).toLocaleString('pt-BR') : '',
      render: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—',
    },
    { id: 'jogo', label: 'Jogo', value: (jogo) => `${jogo.equipeA?.nome ?? ''} x ${jogo.equipeB?.nome ?? ''}` },
    { id: 'competicao', label: 'Competição', value: (jogo) => `${jogo.competicao.nome} · ${jogo.categoria.nome}` },
    {
      id: 'escala', label: 'Escala', value: (jogo) => jogo.escalas?.[0]?.resposta ?? 'SEM ÁRBITRO',
      filterOptions: [
        { value: 'SEM ÁRBITRO', label: 'Sem árbitro' },
        { value: 'PENDENTE', label: 'Aguardando' },
        { value: 'ACEITO', label: 'Confirmada' },
        { value: 'RECUSADO', label: 'Recusada' },
      ],
      render: (jogo) => escalaChip(jogo),
    },
  ], []);

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Arbitragem</Typography>
        </Box>
        <Button variant="contained" onClick={() => { setErro(''); setF(arbitroVazio); setAberto(true); }} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
          Cadastrar árbitro
        </Button>
      </Box>
      {erro && !aberto && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      {mensagem && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMensagem('')}>{mensagem}</Alert>}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        {[['Árbitros disponíveis', arbitros.filter((a) => a.available).length], ['Jogos sem árbitro', semArbitro.length], ['Escalas aguardando resposta', aguardando.length]].map(([t, v]) => (
          <Grid item xs={12} sm={4} key={t as string}><Card><CardContent>
            <Typography color="text.secondary">{t}</Typography><Typography variant="h3" color="primary" fontWeight={800}>{v}</Typography>
          </CardContent></Card></Grid>
        ))}
      </Grid>
      {semArbitro.length > 0 && <Alert severity="warning" sx={{ mb: 2 }}>{semArbitro.length} jogo(s) sem árbitro. Escale em <b>Jogos</b>.</Alert>}

      <Box sx={{ mb: 3 }}>
        <AdminDataTable rows={arbitros} columns={arbitroColumns} rowKey={(arbitro) => arbitro.id} title="Árbitros" emptyMessage="Nenhum árbitro cadastrado." searchLabel="Buscar árbitro" />
      </Box>

      <AdminDataTable
        rows={jogos.filter((j) => j.status !== 'FINISHED')}
        columns={jogoColumns}
        rowKey={(jogo) => jogo.id}
        title="Escalas"
        emptyMessage="Não há jogos pendentes de arbitragem."
        searchLabel="Buscar jogo"
      />

      <FormDialog
        open={aberto}
        title="Cadastrar árbitro"
        erro={erro}
        onClose={() => setAberto(false)}
        onSubmit={salvarArbitro}
        submitLabel={salvando ? 'Enviando convite…' : 'Cadastrar e enviar convite'}
      >
        <TextField label="Nome completo" value={f.name} onChange={(event) => setF({ ...f, name: event.target.value })} required />
        <TextField label="E-mail de acesso" type="email" value={f.email} onChange={(event) => setF({ ...f, email: event.target.value })} required />
        <Typography variant="body2" color="text.secondary">Um convite válido por 24 horas será enviado para definir a senha.</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="Nível de certificação" value={f.certificationLevel} onChange={(event) => setF({ ...f, certificationLevel: event.target.value })} fullWidth />
          <TextField label="Contato" value={f.contact} onChange={(event) => setF({ ...f, contact: event.target.value })} fullWidth />
        </Stack>
      </FormDialog>
    </>
  );
}
