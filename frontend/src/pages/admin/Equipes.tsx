import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import EditRounded from '@mui/icons-material/EditRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { api } from '../../api';
import FormDialog from '../../components/FormDialog';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';
import { CompAdmin } from './Competicoes';

interface Equipe {
  id: string;
  nome: string;
  categoriaId?: string | null;
  escudo?: string | null;
  categoria?: { nome: string; competicao: { nome: string } } | null;
  categoriasEquipe: {
    categoriaId: string;
    treinador?: string | null;
    auxiliares?: string | null;
    preparadorFisico?: string | null;
    categoria: { nome: string; competicao: { nome: string } };
    atletas: { atleta: { id: string } }[];
  }[];
  _count: { atletas: number };
}

interface ContaEquipe {
  id: string;
  email: string;
  equipe: { id: string; nome: string } | null;
  mustChangePassword: boolean;
  activationExpiresAt: string | null;
}

interface EquipeForm {
  nome: string;
  competicaoIds: string[];
  categoriaIds: string[];
}

const vazio: EquipeForm = { nome: '', competicaoIds: [], categoriaIds: [] };
const MAX_ESCUDO_BYTES = 1024 * 1024;
const MAX_ESCUDO_DATA_URL_LENGTH = 1_400_000;

export default function Equipes() {
  const [rows, setRows] = useState<Equipe[]>([]);
  const [comps, setComps] = useState<CompAdmin[]>([]);
  const [aberto, setAberto] = useState(false);
  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [equipeExcluir, setEquipeExcluir] = useState<Equipe | null>(null);
  const [f, setF] = useState<EquipeForm>(vazio);
  const [escudo, setEscudo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [contasEquipe, setContasEquipe] = useState<ContaEquipe[]>([]);
  const [acessoAberto, setAcessoAberto] = useState(false);
  const [acesso, setAcesso] = useState({ email: '' });
  const [erroAcesso, setErroAcesso] = useState('');
  const [mensagemAcesso, setMensagemAcesso] = useState('');
  const [criandoAcesso, setCriandoAcesso] = useState(false);
  const [reenviandoId, setReenviandoId] = useState<string | null>(null);

  const load = async () => {
    try {
      setRows(await api<Equipe[]>('/equipes'));
      setErro('');
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    api<CompAdmin[]>('/competicoes').then(setComps).catch((e) => setErro((e as Error).message));
    api<ContaEquipe[]>('/contas-equipe').then(setContasEquipe).catch((e) => setErro((e as Error).message));
  }, []);

  const criarAcesso = async () => {
    setErroAcesso('');
    setMensagemAcesso('');
    setCriandoAcesso(true);
    try {
      await api('/contas-equipe', { method: 'POST', body: JSON.stringify(acesso) });
      setAcesso({ email: '' });
      setAcessoAberto(false);
      setContasEquipe(await api<ContaEquipe[]>('/contas-equipe'));
      setMensagemAcesso('Convite de ativação enviado por e-mail.');
    } catch (e) {
      setErroAcesso((e as Error).message);
    } finally {
      setCriandoAcesso(false);
    }
  };

  const reenviarConvite = async (conta: ContaEquipe) => {
    setErroAcesso('');
    setMensagemAcesso('');
    setReenviandoId(conta.id);
    try {
      await api(`/contas-equipe/${conta.id}/convite`, { method: 'POST', body: '{}' });
      setContasEquipe(await api<ContaEquipe[]>('/contas-equipe'));
      setMensagemAcesso(`Convite reenviado para ${conta.email}.`);
    } catch (e) {
      setErroAcesso((e as Error).message);
    } finally {
      setReenviandoId(null);
    }
  };

  const abrirNova = () => {
    setIdEditando(null);
    setF(vazio);
    setEscudo('');
    setErro('');
    setAberto(true);
  };

  const abrirEdicao = (equipe: Equipe) => {
    setIdEditando(equipe.id);
    const categoriaIds = equipe.categoriasEquipe?.length
      ? equipe.categoriasEquipe.map((item) => item.categoriaId)
      : equipe.categoriaId ? [equipe.categoriaId] : [];
    setF({
      nome: equipe.nome,
      competicaoIds: [...new Set(comps.flatMap((competicao) =>
        competicao.categorias.some((categoria) => categoriaIds.includes(categoria.id)) ? [competicao.id] : [],
      ))],
      categoriaIds,
    });
    setEscudo(equipe.escudo ?? '');
    setErro('');
    setAberto(true);
  };

  const selecionarEscudo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErro('Escolha uma imagem PNG, JPEG ou WebP.');
      return;
    }
    if (file.size > MAX_ESCUDO_BYTES) {
      setErro('O escudo deve ter no máximo 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string' || reader.result.length > MAX_ESCUDO_DATA_URL_LENGTH) {
        setErro('Não foi possível carregar o escudo. Escolha uma imagem menor que 1 MB.');
        return;
      }
      setErro('');
      setEscudo(reader.result);
    };
    reader.onerror = () => setErro('Não foi possível ler o arquivo de imagem.');
    reader.readAsDataURL(file);
  };

  const salvar = async () => {
    setErro('');
    setSalvando(true);
    try {
      const payload = { nome: f.nome, escudo: escudo || null };
      let equipeId = idEditando;
      if (idEditando) {
        await api(`/equipes/${idEditando}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        const criada = await api<{ id: string }>('/equipes', { method: 'POST', body: JSON.stringify(payload) });
        equipeId = criada.id;
        setIdEditando(criada.id);
      }
      if (!equipeId) throw new Error('Não foi possível identificar a equipe salva.');
      const equipeAtual = rows.find((equipe) => equipe.id === equipeId);
      await api(`/equipes/${equipeId}/categorias`, {
        method: 'PUT',
        body: JSON.stringify({
          categorias: f.categoriaIds.map((categoriaId) => {
            const existente = equipeAtual?.categoriasEquipe.find((item) => item.categoriaId === categoriaId);
            return {
              categoriaId,
              treinador: existente?.treinador ?? '',
              auxiliares: existente?.auxiliares ?? '',
              preparadorFisico: existente?.preparadorFisico ?? '',
              atletaIds: existente?.atletas.map(({ atleta }) => atleta.id) ?? [],
            };
          }),
        }),
      });
      setAberto(false);
      setIdEditando(null);
      await load();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async () => {
    if (!equipeExcluir) return;
    setErro('');
    setExcluindo(true);
    try {
      await api(`/equipes/${equipeExcluir.id}`, { method: 'DELETE' });
      setEquipeExcluir(null);
      await load();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setExcluindo(false);
    }
  };

  const columns = useMemo<AdminTableColumn<Equipe>[]>(() => [
    {
      id: 'nome',
      label: 'Equipe',
      value: (equipe) => equipe.nome,
      render: (equipe) => (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar
            src={equipe.escudo ?? undefined}
            alt={`Escudo ${equipe.nome}`}
            variant="rounded"
            sx={{ width: 42, height: 42, bgcolor: '#f1f5f9', color: '#334155', fontWeight: 800, border: '1px solid #e2e8f0' }}
          >
            {equipe.nome.slice(0, 1).toLocaleUpperCase('pt-BR')}
          </Avatar>
          <Typography fontWeight={700}>{equipe.nome}</Typography>
        </Stack>
      ),
      minWidth: 200,
    },
    {
      id: 'categoria',
      label: 'Competição · categoria',
      value: (equipe) => equipe.categoriasEquipe?.length
        ? equipe.categoriasEquipe.map((item) => `${item.categoria.competicao.nome} · ${item.categoria.nome}`).join(', ')
        : equipe.categoria ? `${equipe.categoria.competicao.nome} · ${equipe.categoria.nome}` : '',
      filterOptions: [...new Set(rows.flatMap((equipe) => equipe.categoriasEquipe?.length
        ? equipe.categoriasEquipe.map((item) => `${item.categoria.competicao.nome} · ${item.categoria.nome}`)
        : equipe.categoria ? [`${equipe.categoria.competicao.nome} · ${equipe.categoria.nome}`] : []))]
        .map((value) => ({ value, label: value })),
    },
    { id: 'atletas', label: 'Atletas', value: (equipe) => equipe._count.atletas, align: 'center' },
    {
      id: 'acoes',
      label: 'Ações',
      value: () => '',
      sortable: false,
      align: 'right',
      render: (equipe) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          <Tooltip title="Editar equipe"><IconButton aria-label={`Editar ${equipe.nome}`} size="small" onClick={() => abrirEdicao(equipe)}><EditRounded fontSize="small" /></IconButton></Tooltip>
          <Tooltip title="Excluir equipe"><IconButton aria-label={`Excluir ${equipe.nome}`} size="small" color="error" onClick={() => { setErro(''); setEquipeExcluir(equipe); }}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
        </Stack>
      ),
    },
  ], [rows]);

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Equipes</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>Gerencie equipes e acompanhe as categorias em que participam.</Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button variant="outlined" onClick={() => { setErroAcesso(''); setAcessoAberto(true); }} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
            Criar acesso de equipe
          </Button>
          <Button variant="contained" onClick={abrirNova} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
            Nova equipe
          </Button>
        </Stack>
      </Box>

      {erroAcesso && !acessoAberto && <Alert severity="error" sx={{ mb: 2 }}>{erroAcesso}</Alert>}
      {mensagemAcesso && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMensagemAcesso('')}>{mensagemAcesso}</Alert>}
      {contasEquipe.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Acessos de equipe</Typography>
          <Stack spacing={1}>
            {contasEquipe.map((conta) => (
              <Stack key={conta.id} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Chip
                  label={`${conta.email} · ${conta.equipe?.nome ?? 'equipe ainda não cadastrada'} · ${conta.mustChangePassword ? 'convite pendente' : 'ativo'}`}
                  variant="outlined"
                />
                {conta.mustChangePassword && (
                  <Button size="small" onClick={() => reenviarConvite(conta)} disabled={reenviandoId === conta.id}>
                    {reenviandoId === conta.id ? 'Enviando…' : 'Reenviar convite'}
                  </Button>
                )}
              </Stack>
            ))}
          </Stack>
        </Box>
      )}

      {erro && !aberto && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(equipe) => equipe.id}
        title="Cadastro de equipes"
        searchLabel="Buscar equipe"
        emptyMessage={rows.length ? 'Nenhuma equipe encontrada para esses filtros.' : 'Nenhuma equipe cadastrada. Use “Nova equipe” para começar.'}
        minWidth={1040}
      />

      <FormDialog
        open={aberto}
        title={idEditando ? 'Alterar equipe' : 'Nova equipe'}
        erro={erro}
        onClose={() => setAberto(false)}
        onSubmit={salvar}
        submitLabel={salvando ? 'Salvando…' : idEditando ? 'Salvar alterações' : 'Salvar equipe'}
      >
        <TextField label="Nome da equipe" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required />
        <Typography variant="body2" color="text.secondary">
          Selecione as competições e, em seguida, as categorias participantes. A comissão e o elenco podem ser ajustados por categoria no portal da equipe.
        </Typography>
        <Autocomplete
          multiple
          options={comps}
          value={comps.filter((competicao) => f.competicaoIds.includes(competicao.id))}
          onChange={(_, selecionadas) => {
            const competicaoIds = selecionadas.map((competicao) => competicao.id);
            const categoriaIdsValidos = new Set(selecionadas.flatMap((competicao) => competicao.categorias.map((categoria) => categoria.id)));
            setF((atual) => ({
              ...atual,
              competicaoIds,
              categoriaIds: atual.categoriaIds.filter((id) => categoriaIdsValidos.has(id)),
            }));
          }}
          getOptionLabel={(competicao) => competicao.nome}
          isOptionEqualToValue={(opcao, valor) => opcao.id === valor.id}
          renderInput={(params) => <TextField {...params} label="Competições" placeholder="Selecione uma ou mais" />}
        />
        <Autocomplete
          multiple
          options={comps.filter((competicao) => f.competicaoIds.includes(competicao.id)).flatMap((competicao) =>
            competicao.categorias.map((categoria) => ({ ...categoria, competicaoNome: competicao.nome })),
          )}
          value={comps.flatMap((competicao) => competicao.categorias
            .filter((categoria) => f.categoriaIds.includes(categoria.id))
            .map((categoria) => ({ ...categoria, competicaoNome: competicao.nome })))}
          onChange={(_, selecionadas) => setF((atual) => ({ ...atual, categoriaIds: selecionadas.map((categoria) => categoria.id) }))}
          getOptionLabel={(categoria) => `${categoria.competicaoNome} · ${categoria.nome}`}
          isOptionEqualToValue={(opcao, valor) => opcao.id === valor.id}
          disabled={!f.competicaoIds.length}
          renderInput={(params) => <TextField {...params} label="Categorias" placeholder="Selecione uma ou mais" />}
        />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', p: 2, border: '1px dashed #cbd5e1', borderRadius: 3 }}>
          <Avatar
            src={escudo || undefined}
            alt="Prévia do escudo"
            variant="rounded"
            sx={{ width: 72, height: 72, bgcolor: '#f1f5f9', color: '#334155', fontSize: 24, fontWeight: 800, border: '1px solid #e2e8f0' }}
          >
            {f.nome.slice(0, 1).toLocaleUpperCase('pt-BR')}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Typography fontWeight={700}>Escudo da equipe</Typography>
            <Typography variant="body2" color="text.secondary">PNG, JPEG ou WebP · máximo 1 MB</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Button component="label" size="small" variant="outlined" sx={{ textTransform: 'none' }}>
                Escolher imagem
                <input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={selecionarEscudo} />
              </Button>
              {escudo && <Button size="small" color="inherit" onClick={() => setEscudo('')} sx={{ textTransform: 'none' }}>Remover</Button>}
            </Stack>
          </Box>
        </Box>
      </FormDialog>

      <Dialog open={!!equipeExcluir} onClose={() => !excluindo && setEquipeExcluir(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Excluir equipe?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            A equipe <b>{equipeExcluir?.nome}</b> será removida. Não será possível excluir equipes vinculadas a atletas, inscrições ou jogos.
          </Typography>
          {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setEquipeExcluir(null)} disabled={excluindo}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={excluir} disabled={excluindo}>
            {excluindo ? 'Excluindo…' : 'Excluir equipe'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={acessoAberto} onClose={() => !criandoAcesso && setAcessoAberto(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Criar acesso de equipe</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Enviaremos um link para este e-mail. Após ativar o acesso, o gestor cadastra a equipe uma vez, seleciona várias categorias e configura comissão e elenco separadamente em cada uma. O link para definir a senha é válido por 24 horas.
          </Typography>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {erroAcesso && <Alert severity="error">{erroAcesso}</Alert>}
            <TextField
              label="E-mail"
              type="email"
              value={acesso.email}
              onChange={(e) => setAcesso({ email: e.target.value })}
              required
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setAcessoAberto(false)} disabled={criandoAcesso}>Cancelar</Button>
          <Button variant="contained" onClick={criarAcesso} disabled={criandoAcesso || !acesso.email}>
            {criandoAcesso ? 'Enviando convite…' : 'Criar acesso e enviar convite'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
