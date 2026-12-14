import { ChangeEvent, useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { api, brl, MODALIDADES } from '../../api';
import FormDialog from '../../components/FormDialog';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';
import EditRounded from '@mui/icons-material/EditRounded';

interface Cat { id: string; nome: string; valorInscricao: string; idadeMin?: number | null; idadeMax?: number | null }
interface CatForm { id?: string; nome: string; valorInscricao: string; idadeMin: string; idadeMax: string }
export interface CompAdmin { id: string; nome: string; modalidade: string; status: string; cidade?: string; descricao?: string; foto?: string | null; dataInicio?: string; dataFim?: string; categorias: Cat[] }
interface ModalidadeCadastro { chave: string; nome: string; icone: string; ativa: boolean }

const vazio = { nome: '', modalidade: 'futsal', cidade: '', descricao: '', dataInicio: '', dataFim: '', status: 'ACTIVE' };
const categoriaVazia = (): CatForm => ({ nome: '', valorInscricao: '', idadeMin: '', idadeMax: '' });
const categoriasSugeridas = ['Geral', ...Array.from({ length: 14 }, (_, i) => `Sub-${i + 7}`), 'Adulto'];
const rotuloStatus = (status: string) => ({
  ACTIVE: 'Inscrições abertas',
  CLOSED: 'Encerrada',
  DRAFT: 'Rascunho',
}[status] ?? status);

const categoriaComFaixaEtaria = (nome: string): Partial<CatForm> => {
  const sub = /^sub-(\d+)$/i.exec(nome.trim());
  if (sub) {
    const idadeMax = Number(sub[1]);
    return { idadeMax: String(idadeMax), idadeMin: String(Math.max(0, idadeMax - 3)) };
  }
  if (nome.trim().toLocaleLowerCase('pt-BR') === 'adulto') {
    return { idadeMin: '18', idadeMax: '' };
  }
  if (nome.trim().toLocaleLowerCase('pt-BR') === 'geral') {
    return { idadeMin: '', idadeMax: '' };
  }
  return {};
};

export default function Competicoes() {
  const [rows, setRows] = useState<CompAdmin[]>([]);
  const [modalidades, setModalidades] = useState<ModalidadeCadastro[]>([]);
  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState<'create' | 'edit'>('create');
  const [idAtual, setIdAtual] = useState<string | null>(null);
  const [f, setF] = useState(vazio);
  const [foto, setFoto] = useState('');
  const [cats, setCats] = useState<CatForm[]>([categoriaVazia()]);
  const [taxaReplicada, setTaxaReplicada] = useState('');
  const [erro, setErro] = useState('');

  const load = () => api<CompAdmin[]>('/competicoes').then(setRows).catch((e) => setErro((e as Error).message));
  useEffect(() => {
    load();
    api<ModalidadeCadastro[]>('/modalidades').then(setModalidades).catch((e) => setErro((e as Error).message));
  }, []);

  const set = (k: keyof typeof vazio) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const abrir = () => {
    setModo('create');
    setIdAtual(null);
    setF(vazio);
    setFoto('');
    setCats([categoriaVazia()]);
    setTaxaReplicada('');
    setErro('');
    setAberto(true);
  };

  const abrirEdicao = (c: CompAdmin) => {
    setModo('edit');
    setIdAtual(c.id);
    setF({
      nome: c.nome,
      modalidade: c.modalidade,
      cidade: c.cidade ?? '',
      descricao: c.descricao ?? '',
      dataInicio: c.dataInicio ? c.dataInicio.slice(0, 10) : '',
      dataFim: c.dataFim ? c.dataFim.slice(0, 10) : '',
      status: c.status,
    });
    setFoto(c.foto ?? '');
    setCats(c.categorias.length ? c.categorias.map((categ) => {
      const faixa = categoriaComFaixaEtaria(categ.nome);
      return {
        id: categ.id,
        nome: categ.nome,
        valorInscricao: String(categ.valorInscricao ?? ''),
        idadeMin: categ.idadeMin == null ? faixa.idadeMin ?? '' : String(categ.idadeMin),
        idadeMax: categ.idadeMax == null ? faixa.idadeMax ?? '' : String(categ.idadeMax),
      };
    }) : [categoriaVazia()]);
    setTaxaReplicada('');
    setErro('');
    setAberto(true);
  };

  const selecionarFoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErro('Escolha uma imagem PNG, JPEG ou WebP.');
      return;
    }
    if (file.size > 1_048_576) {
      setErro('A foto deve ter no máximo 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string' || reader.result.length > 1_400_000) {
        setErro('Não foi possível carregar a foto. Escolha uma imagem menor que 1 MB.');
        return;
      }
      setErro('');
      setFoto(reader.result);
    };
    reader.onerror = () => setErro('Não foi possível ler o arquivo de imagem.');
    reader.readAsDataURL(file);
  };

  const salvar = async () => {
    setErro('');
    try {
      const nomesCategorias = cats.map((c) => c.nome.trim().toLocaleLowerCase('pt-BR'));
      if (nomesCategorias.some((nome) => !nome)) {
        setErro('Informe o nome de todas as categorias.');
        return;
      }
      if (new Set(nomesCategorias).size !== nomesCategorias.length) {
        setErro('Não é permitido cadastrar categorias com nomes repetidos.');
        return;
      }

      const payload = {
        ...f,
        foto: foto || null,
        categorias: cats.map((c) => ({
          ...(c.id ? { id: c.id } : {}),
          nome: c.nome,
          valorInscricao: Number(c.valorInscricao || 0),
          idadeMin: c.idadeMin === '' ? null : Number(c.idadeMin),
          idadeMax: c.idadeMax === '' ? null : Number(c.idadeMax),
        })),
      };

      if (modo === 'edit' && idAtual) {
        await api(`/competicoes/${idAtual}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await api('/competicoes', { method: 'POST', body: JSON.stringify(payload) });
      }
      setAberto(false);
      load();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const columns: AdminTableColumn<CompAdmin>[] = [
    { id: 'nome', label: 'Nome', value: (competicao) => competicao.nome },
    {
      id: 'modalidade', label: 'Modalidade',
      value: (competicao) => modalidades.find((modalidade) => modalidade.chave === competicao.modalidade)?.nome ?? MODALIDADES[competicao.modalidade]?.label ?? competicao.modalidade,
      filterOptions: modalidades.map((modalidade) => ({ value: modalidade.nome, label: modalidade.nome })),
      render: (competicao) => {
        const modalidade = modalidades.find((item) => item.chave === competicao.modalidade);
        return `${modalidade?.icone ?? MODALIDADES[competicao.modalidade]?.icon ?? ''} ${modalidade?.nome ?? MODALIDADES[competicao.modalidade]?.label ?? competicao.modalidade}`;
      },
    },
    { id: 'cidade', label: 'Cidade', value: (competicao) => competicao.cidade },
    {
      id: 'dataInicio', label: 'Início', value: (competicao) => competicao.dataInicio ? new Date(competicao.dataInicio).getTime() : 0,
      searchValue: (competicao) => competicao.dataInicio ? new Date(competicao.dataInicio).toLocaleDateString('pt-BR') : '',
      render: (competicao) => competicao.dataInicio ? new Date(competicao.dataInicio).toLocaleDateString('pt-BR') : '—',
    },
    { id: 'categorias', label: 'Categorias', value: (competicao) => competicao.categorias.map((categoria) => `${categoria.nome} (${brl(categoria.valorInscricao)})`).join(', ') },
    {
      id: 'status', label: 'Status', value: (competicao) => competicao.status,
      filterOptions: [...new Set(rows.map((competicao) => competicao.status))].map((value) => ({ value, label: rotuloStatus(value) })),
      render: (competicao) => (
        <Chip size="small" label={rotuloStatus(competicao.status)} color={competicao.status === 'ACTIVE' ? 'success' : 'default'} />
      ),
      sortable: false,
    },
    {
      id: 'acoes', label: 'Ações', value: () => '', sortable: false, align: 'right',
      render: (competicao) => (
        <IconButton aria-label={`Editar ${competicao.nome}`} size="small" onClick={() => abrirEdicao(competicao)}>
          <EditRounded fontSize="small" />
        </IconButton>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Competições</Typography>
        </Box>
        <Button variant="contained" onClick={abrir} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>Nova competição</Button>
      </Box>

      {erro && !aberto && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(competicao) => competicao.id}
        title="Competições cadastradas"
        searchLabel="Buscar competição"
        emptyMessage="Nenhuma competição cadastrada."
        minWidth={900}
      />

      <FormDialog open={aberto} title={modo === 'edit' ? 'Editar competição' : 'Nova competição'} erro={erro} onClose={() => setAberto(false)} onSubmit={salvar} submitLabel={modo === 'edit' ? 'Salvar alterações' : 'Salvar'} maxWidth="xl">
        <Box>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>Dados da competição</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' }, gap: 2 }}>
            <TextField label="Nome" value={f.nome} onChange={set('nome')} required />
            <TextField select label="Modalidade" value={f.modalidade} onChange={set('modalidade')} fullWidth required>
              {modalidades.filter((modalidade) => modalidade.ativa || modalidade.chave === f.modalidade).map((modalidade) => <MenuItem key={modalidade.chave} value={modalidade.chave}>{modalidade.icone} {modalidade.nome}{modalidade.ativa ? '' : ' · inativa'}</MenuItem>)}
            </TextField>
            <TextField select label="Status" value={f.status} onChange={set('status')} fullWidth>
              <MenuItem value="DRAFT">Rascunho</MenuItem>
              <MenuItem value="ACTIVE">Inscrições abertas</MenuItem>
              <MenuItem value="CLOSED">Encerrada</MenuItem>
            </TextField>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
            <TextField label="Cidade" value={f.cidade} onChange={set('cidade')} placeholder="Luz/MG" />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="Início" type="date" value={f.dataInicio} onChange={set('dataInicio')} InputLabelProps={{ shrink: true }} fullWidth />
              <TextField label="Fim" type="date" value={f.dataFim} onChange={set('dataFim')} InputLabelProps={{ shrink: true }} fullWidth />
            </Box>
          </Box>
          <TextField label="Descrição" value={f.descricao} onChange={set('descricao')} multiline minRows={2} fullWidth sx={{ mt: 2 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mt: 2, p: 2, border: '1px dashed #cbd5e1', borderRadius: 3 }}>
            <Avatar
              src={foto || undefined}
              alt="Prévia da foto da competição"
              variant="rounded"
              sx={{ width: 96, height: 72, bgcolor: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0' }}
            >
              {modalidades.find((modalidade) => modalidade.chave === f.modalidade)?.icone ?? MODALIDADES[f.modalidade]?.icon}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 180 }}>
              <Typography fontWeight={700}>Foto da competição</Typography>
              <Typography variant="body2" color="text.secondary">PNG, JPEG ou WebP · máximo 1 MB. Ela aparece nos destaques da página inicial.</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <Button component="label" size="small" variant="outlined" sx={{ textTransform: 'none' }}>
                  Escolher imagem
                  <input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={selecionarFoto} />
                </Button>
                {foto && <Button size="small" color="inherit" onClick={() => setFoto('')} sx={{ textTransform: 'none' }}>Remover</Button>}
              </Stack>
            </Box>
          </Box>
        </Box>

        <Box sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
          <Typography variant="subtitle2" fontWeight={800}>Categorias, taxa e faixa etária</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
            A idade é calculada na data de início da competição.
          </Typography>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1.5 }}>
            <TextField
              label="Taxa única para todas"
              type="number"
              value={taxaReplicada}
              onChange={(e) => setTaxaReplicada(e.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
              sx={{ minWidth: { sm: 220 } }}
            />
            <Button
              variant="outlined"
              disabled={taxaReplicada === '' || Number(taxaReplicada) < 0}
              onClick={() => setCats((atuais) => atuais.map((categoria) => ({
                ...categoria,
                valorInscricao: String(Number(taxaReplicada)),
              })))}
            >
              Replicar taxa
            </Button>
          </Stack>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
            {categoriasSugeridas.map((nome) => {
              const selecionada = cats.some((c) => c.nome.trim().toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'));
              return (
                <Chip
                  key={nome}
                  size="small"
                  label={nome}
                  variant={selecionada ? 'filled' : 'outlined'}
                  color={selecionada ? 'primary' : 'default'}
                  onClick={() => {
                    if (selecionada) return;
                    setCats((atuais) => {
                      const vazia = atuais.findIndex((c) => !c.nome.trim() && !c.id);
                      if (vazia >= 0) {
                        return atuais.map((c, i) => i === vazia ? { ...c, nome, ...categoriaComFaixaEtaria(nome) } : c);
                      }
                      return [...atuais, { ...categoriaVazia(), nome, ...categoriaComFaixaEtaria(nome) }];
                    });
                  }}
                />
              );
            })}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 1 }}>
            {cats.map((c, i) => (
              <Box
                key={c.id ?? i}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 2fr) minmax(150px, 1fr) minmax(145px, 1fr) minmax(145px, 1fr) 40px' },
                  gap: 1,
                  alignItems: 'center',
                  p: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  bgcolor: 'grey.50',
                }}
              >
                <TextField
                  label="Categoria"
                  value={c.nome}
                  onChange={(e) => {
                    const nome = e.target.value;
                    setCats(cats.map((x, j) => (j === i ? { ...x, nome, ...categoriaComFaixaEtaria(nome) } : x)));
                  }}
                  required
                  fullWidth
                />
                <TextField
                  label="Taxa (R$)"
                  type="number"
                  value={c.valorInscricao}
                  onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, valorInscricao: e.target.value } : x)))}
                  inputProps={{ min: 0, step: '0.01' }}
                  required
                  fullWidth
                />
                <TextField label="Idade mínima" type="number" value={c.idadeMin} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, idadeMin: e.target.value } : x)))} inputProps={{ min: 0, max: 120, step: 1 }} fullWidth />
                <TextField label="Idade máxima" type="number" value={c.idadeMax} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, idadeMax: e.target.value } : x)))} inputProps={{ min: 0, max: 120, step: 1 }} fullWidth />
                {cats.length > 1 ? (
                  <IconButton onClick={() => setCats(cats.filter((_, j) => j !== i))} aria-label={`remover categoria ${c.nome || i + 1}`} color="error">
                    ✕
                  </IconButton>
                ) : <Box />}
              </Box>
            ))}
          </Box>

          <Button sx={{ mt: 1.5 }} onClick={() => setCats([...cats, categoriaVazia()])}>+ Adicionar categoria</Button>
        </Box>
      </FormDialog>
    </>
  );
}
