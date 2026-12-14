import { ChangeEvent, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  MenuItem, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import { api } from '../../api';
import { formatarCpf, validarCpf } from '../../cpf';
import FormDialog from '../../components/FormDialog';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';

interface Atleta {
  id: string;
  name: string;
  equipeId?: string | null;
  equipe?: { nome: string } | null;
  numeroCamisa?: number | null;
  birthDate?: string | null;
  cpf?: string | null;
  gender?: string | null;
}

interface Equipe { id: string; nome: string }

const vazio = { name: '', equipeId: '', numeroCamisa: '', birthDate: '', cpf: '', gender: '' };
export default function Atletas() {
  const [rows, setRows] = useState<Atleta[]>([]);
  const [equipes, setEquipes] = useState<Equipe[]>([]);
  const [aberto, setAberto] = useState(false);
  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [atletaExcluir, setAtletaExcluir] = useState<Atleta | null>(null);
  const [f, setF] = useState(vazio);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const load = async () => {
    try {
      setRows(await api<Atleta[]>('/atletas'));
      setErro('');
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    api<Equipe[]>('/equipes').then(setEquipes).catch((e) => setErro((e as Error).message));
  }, []);

  const set = (key: keyof typeof vazio) => (event: ChangeEvent<HTMLInputElement>) => {
    setF((atual) => ({ ...atual, [key]: key === 'cpf' ? formatarCpf(event.target.value) : event.target.value }));
  };

  const abrirNovo = () => {
    setIdEditando(null);
    setF(vazio);
    setErro('');
    setAberto(true);
  };

  const abrirEdicao = (atleta: Atleta) => {
    setIdEditando(atleta.id);
    setF({
      name: atleta.name,
      equipeId: atleta.equipeId ?? '',
      numeroCamisa: atleta.numeroCamisa == null ? '' : String(atleta.numeroCamisa),
      birthDate: atleta.birthDate?.slice(0, 10) ?? '',
      cpf: formatarCpf(atleta.cpf ?? ''),
      gender: atleta.gender ?? '',
    });
    setErro('');
    setAberto(true);
  };

  const salvar = async () => {
    setErro('');
    const cpf = f.cpf.replace(/\D/g, '');
    if (cpf && !validarCpf(cpf)) {
      setErro('Informe um CPF válido.');
      return;
    }
    setSalvando(true);
    try {
      const payload = {
        ...f,
        cpf: cpf || null,
        numeroCamisa: f.numeroCamisa === '' ? null : Number(f.numeroCamisa),
      };
      await api(idEditando ? `/atletas/${idEditando}` : '/atletas', {
        method: idEditando ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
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
    if (!atletaExcluir) return;
    setErro('');
    setExcluindo(true);
    try {
      await api(`/atletas/${atletaExcluir.id}`, { method: 'DELETE' });
      setAtletaExcluir(null);
      await load();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setExcluindo(false);
    }
  };

  const columns: AdminTableColumn<Atleta>[] = [
    { id: 'numeroCamisa', label: 'Nº', value: (atleta) => atleta.numeroCamisa },
    { id: 'name', label: 'Atleta', value: (atleta) => atleta.name },
    {
      id: 'equipe', label: 'Equipe', value: (atleta) => atleta.equipe?.nome ?? '',
      filterOptions: [...new Set(rows.map((atleta) => atleta.equipe?.nome).filter((value): value is string => Boolean(value)))]
        .map((value) => ({ value, label: value })),
    },
    {
      id: 'birthDate', label: 'Nascimento', value: (atleta) => atleta.birthDate ? new Date(atleta.birthDate).getTime() : 0,
      searchValue: (atleta) => atleta.birthDate ? new Date(atleta.birthDate).toLocaleDateString('pt-BR') : '',
      render: (atleta) => atleta.birthDate ? new Date(atleta.birthDate).toLocaleDateString('pt-BR') : '—',
    },
    {
      id: 'acoes', label: 'Ações', value: () => '', sortable: false, align: 'right',
      render: (atleta) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          <Tooltip title="Editar atleta"><IconButton aria-label={`Editar ${atleta.name}`} size="small" onClick={() => abrirEdicao(atleta)}><EditRounded fontSize="small" /></IconButton></Tooltip>
          <Tooltip title="Excluir atleta"><IconButton aria-label={`Excluir ${atleta.name}`} size="small" color="error" onClick={() => { setErro(''); setAtletaExcluir(atleta); }}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Atletas</Typography>
        </Box>
        <Button variant="contained" onClick={abrirNovo} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>Novo atleta</Button>
      </Box>

      {erro && !aberto && !atletaExcluir && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(atleta) => atleta.id}
        title="Atletas cadastrados"
        searchLabel="Buscar atleta"
        emptyMessage="Nenhum atleta cadastrado."
      />
      <FormDialog
        open={aberto}
        title={idEditando ? 'Editar atleta' : 'Novo atleta'}
        erro={erro}
        onClose={() => setAberto(false)}
        onSubmit={salvar}
        submitLabel={salvando ? 'Salvando…' : 'Salvar atleta'}
      >
        <TextField label="Nome completo" value={f.name} onChange={set('name')} required />
        <TextField select label="Equipe" value={f.equipeId} onChange={set('equipeId')}>
          <MenuItem value="">Sem equipe</MenuItem>
          {equipes.map((equipe) => <MenuItem key={equipe.id} value={equipe.id}>{equipe.nome}</MenuItem>)}
        </TextField>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="Nº camisa" type="number" value={f.numeroCamisa} onChange={set('numeroCamisa')} inputProps={{ min: 0, max: 999 }} />
          <TextField label="Nascimento" type="date" value={f.birthDate} onChange={set('birthDate')} InputLabelProps={{ shrink: true }} fullWidth />
          <TextField select label="Sexo" value={f.gender} onChange={set('gender')} sx={{ minWidth: 120 }}>
            <MenuItem value="">—</MenuItem><MenuItem value="M">Masculino</MenuItem><MenuItem value="F">Feminino</MenuItem>
          </TextField>
        </Stack>
        <TextField
          label="CPF"
          value={f.cpf}
          onChange={set('cpf')}
          inputProps={{ inputMode: 'numeric', maxLength: 14 }}
          helperText="O CPF é validado pelo dígito verificador; a data de nascimento deve ser informada separadamente."
          required={!idEditando}
        />
      </FormDialog>

      <Dialog open={!!atletaExcluir} onClose={() => !excluindo && setAtletaExcluir(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Excluir atleta?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            O cadastro de <b>{atletaExcluir?.name}</b> será removido. Não será possível excluir atletas vinculados a súmulas, inscrições ou categorias.
          </Typography>
          {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setAtletaExcluir(null)} disabled={excluindo}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={excluir} disabled={excluindo}>
            {excluindo ? 'Excluindo…' : 'Excluir atleta'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
