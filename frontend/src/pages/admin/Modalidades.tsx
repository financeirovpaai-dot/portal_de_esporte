import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Stack, Switch, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import { api } from '../../api';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';
import FormDialog from '../../components/FormDialog';

interface ModalidadeItem { chave: string; nome: string; icone: string; ativa: boolean }
const vazio = { chave: '', nome: '', icone: '🏆', ativa: true };

function gerarChave(nome: string) {
  return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export default function Modalidades() {
  const [rows, setRows] = useState<ModalidadeItem[]>([]);
  const [aberto, setAberto] = useState(false);
  const [chaveEditando, setChaveEditando] = useState<string | null>(null);
  const [excluir, setExcluir] = useState<ModalidadeItem | null>(null);
  const [form, setForm] = useState(vazio);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const load = async () => {
    try {
      setRows(await api<ModalidadeItem[]>('/modalidades'));
      setErro('');
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  useEffect(() => { load(); }, []);

  const abrirNova = () => {
    setChaveEditando(null);
    setForm(vazio);
    setErro('');
    setAberto(true);
  };

  const editar = (item: ModalidadeItem) => {
    setChaveEditando(item.chave);
    setForm({ ...item });
    setErro('');
    setAberto(true);
  };

  const salvar = async () => {
    setErro('');
    setSalvando(true);
    try {
      const payload = chaveEditando
        ? { nome: form.nome, icone: form.icone, ativa: form.ativa }
        : { ...form, chave: form.chave || gerarChave(form.nome) };
      await api(chaveEditando ? `/modalidades/${chaveEditando}` : '/modalidades', {
        method: chaveEditando ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      setAberto(false);
      await load();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const remover = async () => {
    if (!excluir) return;
    setErro('');
    try {
      await api(`/modalidades/${excluir.chave}`, { method: 'DELETE' });
      setExcluir(null);
      await load();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const columns: AdminTableColumn<ModalidadeItem>[] = [
    { id: 'icone', label: 'Ícone', value: (item) => item.icone, render: (item) => <Typography fontSize={24}>{item.icone}</Typography>, align: 'center' },
    { id: 'nome', label: 'Modalidade', value: (item) => item.nome },
    { id: 'chave', label: 'Identificador', value: (item) => item.chave },
    {
      id: 'situacao', label: 'Situação', value: (item) => item.ativa ? 'Ativa' : 'Inativa',
      render: (item) => <Chip size="small" label={item.ativa ? 'Ativa' : 'Inativa'} color={item.ativa ? 'success' : 'default'} />,
    },
    {
      id: 'acoes', label: 'Ações', value: () => '', sortable: false, align: 'right',
      render: (item) => (
        <Stack direction="row" justifyContent="flex-end">
          <Tooltip title="Editar modalidade"><IconButton aria-label={`Editar ${item.nome}`} size="small" onClick={() => editar(item)}><EditRounded fontSize="small" /></IconButton></Tooltip>
          <Tooltip title="Excluir modalidade"><IconButton aria-label={`Excluir ${item.nome}`} size="small" color="error" onClick={() => { setErro(''); setExcluir(item); }}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Modalidades</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>Gerencie o catálogo usado nos cadastros de competições.</Typography>
        </Box>
        <Button variant="contained" onClick={abrirNova} sx={{ px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>Nova modalidade</Button>
      </Box>
      {erro && !aberto && !excluir && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      <AdminDataTable rows={rows} columns={columns} rowKey={(item) => item.chave} title="Modalidades cadastradas" searchLabel="Buscar modalidade" />

      <FormDialog open={aberto} title={chaveEditando ? 'Editar modalidade' : 'Nova modalidade'} erro={erro} onClose={() => setAberto(false)} onSubmit={salvar} submitLabel={salvando ? 'Salvando…' : 'Salvar modalidade'}>
        <TextField label="Nome" value={form.nome} onChange={(event) => {
          const nome = event.target.value;
          setForm((atual) => ({ ...atual, nome, ...(!chaveEditando ? { chave: gerarChave(nome) } : {}) }));
        }} required inputProps={{ maxLength: 80 }} />
        <TextField label="Identificador" value={form.chave} onChange={(event) => setForm((atual) => ({ ...atual, chave: event.target.value }))} disabled={!!chaveEditando} required helperText="Use letras minúsculas, números e sublinhados." />
        <TextField label="Ícone" value={form.icone} onChange={(event) => setForm((atual) => ({ ...atual, icone: event.target.value }))} inputProps={{ maxLength: 24 }} helperText="Pode ser um emoji ou um símbolo curto." />
        {chaveEditando && <Stack direction="row" alignItems="center"><Switch checked={form.ativa} onChange={(event) => setForm((atual) => ({ ...atual, ativa: event.target.checked }))} /><Typography>Modalidade ativa</Typography></Stack>}
      </FormDialog>

      <Dialog open={!!excluir} onClose={() => setExcluir(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Excluir modalidade?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">A modalidade <b>{excluir?.nome}</b> só pode ser excluída se não estiver vinculada a competições. Caso esteja em uso, desative-a.</Typography>
          {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setExcluir(null)}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={remover}>Excluir modalidade</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
