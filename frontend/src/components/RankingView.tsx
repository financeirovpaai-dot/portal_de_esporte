import { useEffect, useState } from 'react';
import { Alert, Avatar, Box, MenuItem, Stack, TextField, Typography } from '@mui/material';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import WorkspacePremiumRounded from '@mui/icons-material/WorkspacePremiumRounded';
import { api, MODALIDADES } from '../api';
import AdminDataTable, { AdminTableColumn } from './AdminDataTable';

interface Linha {
  posicao: number; equipe: string; participacoes: number; titulos: number; vices: number; terceiros: number;
  finais: number; vitorias: number; empates: number; pontos: number;
}
interface Opcoes { anos: number[]; cidades: string[]; categorias: string[] }
interface ModalidadeCadastro { chave: string; nome: string; icone: string; ativa: boolean }

const medalha = (posicao: number) => {
  const medalhas = {
    1: { Icon: EmojiEventsRounded, color: '#d99b18', label: '1º lugar' },
    2: { Icon: WorkspacePremiumRounded, color: '#718096', label: '2º lugar' },
    3: { Icon: WorkspacePremiumRounded, color: '#a66a3f', label: '3º lugar' },
  } as const;
  const medalhaAtual = medalhas[posicao as keyof typeof medalhas];
  if (!medalhaAtual) return posicao;
  const { Icon, color, label } = medalhaAtual;
  return (
    <Avatar aria-label={label} sx={{ width: 34, height: 34, mx: 'auto', bgcolor: `${color}1a`, color }}>
      <Icon fontSize="small" />
    </Avatar>
  );
};

/** Ranking Plataforma (modo 'plataforma') ou Maiores Vencedores (modo 'vencedores'), com filtros. */
export default function RankingView({ modo }: { modo: 'plataforma' | 'vencedores' }) {
  const [f, setF] = useState({ modalidade: '', ano: '', cidade: '', categoria: '' });
  const [op, setOp] = useState<Opcoes>({ anos: [], cidades: [], categorias: [] });
  const [modalidades, setModalidades] = useState<ModalidadeCadastro[]>([]);
  const [modalidadesCarregadas, setModalidadesCarregadas] = useState(false);
  const [rows, setRows] = useState<Linha[] | null>(null);
  const [regras, setRegras] = useState<Record<string, number> | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<Opcoes>('/ranking/filtros').then(setOp).catch((e) => setErro(e.message));
    api<ModalidadeCadastro[]>('/modalidades')
      .then((items) => { setModalidades(items.filter((item) => item.ativa)); setModalidadesCarregadas(true); })
      .catch((e) => setErro(e.message));
  }, []);
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    setErro('');
    if (modo === 'plataforma') {
      api<{ regras: Record<string, number>; ranking: Linha[] }>(`/ranking/plataforma?${qs}`)
        .then((r) => { setRows(r.ranking); setRegras(r.regras); }).catch((e) => setErro(e.message));
    } else {
      api<Linha[]>(`/ranking/maiores-vencedores?${qs}`).then(setRows).catch((e) => setErro(e.message));
    }
  }, [f, modo]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const columns: AdminTableColumn<Linha>[] = [
    { id: 'posicao', label: '#', value: (linha) => linha.posicao, render: (linha) => <Typography fontWeight={800}>{medalha(linha.posicao)}</Typography>, align: 'center' },
    { id: 'equipe', label: 'Equipe', value: (linha) => linha.equipe },
    ...(modo === 'plataforma' ? [{ id: 'participacoes', label: 'Participações', value: (linha: Linha) => linha.participacoes, align: 'right' as const }] : []),
    { id: 'titulos', label: 'Títulos', value: (linha) => linha.titulos, align: 'right' },
    { id: 'vices', label: 'Vices', value: (linha) => linha.vices, align: 'right' },
    ...(modo === 'plataforma' ? [{ id: 'terceiros', label: '3º lugar', value: (linha: Linha) => linha.terceiros, align: 'right' as const }] : []),
    { id: 'finais', label: 'Finais', value: (linha) => linha.finais, align: 'right' },
    ...(modo === 'plataforma' ? [
      { id: 'vitorias', label: 'Vitórias', value: (linha: Linha) => linha.vitorias, align: 'right' as const },
      { id: 'empates', label: 'Empates', value: (linha: Linha) => linha.empates, align: 'right' as const },
    ] : []),
    { id: 'pontos', label: 'Pontos', value: (linha) => linha.pontos, align: 'right', render: (linha) => <b>{linha.pontos}</b> },
  ];

  return (
    <>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField select size="small" label="Modalidade" value={f.modalidade} onChange={set('modalidade')} sx={{ minWidth: 190 }}>
          <MenuItem value="">Todas as modalidades</MenuItem>
          {(modalidadesCarregadas ? modalidades : Object.entries(MODALIDADES).map(([chave, item]) => ({ chave, nome: item.label, icone: item.icon, ativa: true })))
            .map((item) => <MenuItem key={item.chave} value={item.chave}>{item.icone} {item.nome}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Ano" value={f.ano} onChange={set('ano')} sx={{ minWidth: 120 }}>
          <MenuItem value="">Todos</MenuItem>{op.anos.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Cidade" value={f.cidade} onChange={set('cidade')} sx={{ minWidth: 150 }}>
          <MenuItem value="">Todas</MenuItem>{op.cidades.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Categoria" value={f.categoria} onChange={set('categoria')} sx={{ minWidth: 150 }}>
          <MenuItem value="">Todas</MenuItem>{op.categorias.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
      </Stack>

      {erro && <Alert severity="error">{erro}</Alert>}
      {rows && <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(linha) => linha.equipe}
        title={modo === 'plataforma' ? 'Classificação da plataforma' : 'Maiores vencedores'}
        searchLabel="Buscar equipe"
        emptyMessage="Nenhum resultado para os filtros escolhidos."
        minWidth={720}
      />}
      {modo === 'plataforma' && regras && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Pontuação: participação {regras.participacao} · vitória {regras.vitoria} · empate {regras.empate} · título +{regras.titulo} · vice +{regras.vice} · 3º lugar +{regras.terceiro}.
            Títulos, vices e 3º lugares contam apenas em competições encerradas.
          </Typography>
        </Box>
      )}
    </>
  );
}
