import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography,
} from '@mui/material';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import { api } from '../../api';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';
import RegistrarSumula from './RegistrarSumula';

interface Item {
  id: string; encerradoEm: string; arbitro: { name: string } | null;
  jogo: {
    id: string; equipeA: { nome: string }; equipeB: { nome: string }; competicao: { nome: string }; categoria: { nome: string };
    resultado?: { placarA: number; placarB: number };
  };
  _count: { gols: number; cartoes: number; substituicoes: number; ocorrencias: number };
}

function Detalhe({ jogoId, onClose }: { jogoId: string; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api(`/sumulas/${jogoId}`).then(setD).catch(() => {}); }, [jogoId]);
  if (!d) return null;
  const { jogo, sumula, resultado } = d;
  const linhas = [
    ...sumula.gols.map((g: any) => ({ m: g.minuto, t: `${g.tipo === 'OWN' ? 'Gol contra' : 'Gol'} — ${g.atleta.name}` })),
    ...sumula.cartoes.map((c: any) => ({ m: c.minuto, t: `Cartão ${c.tipo === 'AMARELO' ? 'amarelo' : 'vermelho'} — ${c.atleta.name}` })),
    ...sumula.substituicoes.map((s: any) => ({ m: s.minuto, t: `Substituição — sai ${s.atletaSaiu.name}, entra ${s.atletaEntra.name}` })),
    ...sumula.ocorrencias.map((o: any) => ({ m: o.minuto ?? 0, t: `Ocorrência — ${o.descricao}` })),
  ].sort((a, b) => a.m - b.m);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{jogo.competicao.nome} — {jogo.categoria.nome}</DialogTitle>
      <DialogContent>
        <Typography variant="h4" textAlign="center" sx={{ my: 2 }}>
          {jogo.equipeA.nome} <b>{resultado?.placarA}</b> × <b>{resultado?.placarB}</b> {jogo.equipeB.nome}
        </Typography>
        <Stack spacing={0.5}>
          {linhas.map((l, i) => <Typography key={i} variant="body2">{l.m}' — {l.t}</Typography>)}
          {linhas.length === 0 && <Typography variant="body2" color="text.secondary">Sem eventos registrados.</Typography>}
        </Stack>
        {sumula.observacoes && <Typography sx={{ mt: 2 }}><b>Observações da arbitragem:</b> {sumula.observacoes}</Typography>}
        <Button sx={{ mt: 2 }} onClick={onClose}>Fechar</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function Sumulas() {
  const [rows, setRows] = useState<Item[] | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [registrarAberto, setRegistrarAberto] = useState(false);
  const [erro, setErro] = useState('');
  const load = () => api<Item[]>('/sumulas').then(setRows).catch((e) => setErro(e.message));
  useEffect(() => { load(); }, []);

  const columns: AdminTableColumn<Item>[] = [
    { id: 'jogo', label: 'Jogo', value: (sumula) => `${sumula.jogo.equipeA.nome} x ${sumula.jogo.equipeB.nome}` },
    { id: 'competicao', label: 'Competição', value: (sumula) => `${sumula.jogo.competicao.nome} · ${sumula.jogo.categoria.nome}` },
    {
      id: 'placar', label: 'Placar', value: (sumula) => `${sumula.jogo.resultado?.placarA} × ${sumula.jogo.resultado?.placarB}`,
      render: (sumula) => <Chip label={`${sumula.jogo.resultado?.placarA} × ${sumula.jogo.resultado?.placarB}`} />,
    },
    { id: 'arbitro', label: 'Árbitro', value: (sumula) => sumula.arbitro?.name ?? 'Não informado' },
    {
      id: 'eventos', label: 'Eventos',
      value: (sumula) => `${sumula._count.gols} gols · ${sumula._count.cartoes} cartões · ${sumula._count.substituicoes} substituições · ${sumula._count.ocorrencias} ocorrências`,
    },
    {
      id: 'encerradoEm', label: 'Finalizada em', value: (sumula) => new Date(sumula.encerradoEm).getTime(),
      searchValue: (sumula) => new Date(sumula.encerradoEm).toLocaleString('pt-BR'),
      render: (sumula) => new Date(sumula.encerradoEm).toLocaleString('pt-BR'),
    },
    {
      id: 'acoes', label: 'Ações', value: () => '', sortable: false, align: 'right',
      render: (sumula) => (
        <Tooltip title="Ver súmula">
          <IconButton aria-label="Ver súmula" size="small" onClick={() => setAberto(sumula.jogo.id)}>
            <VisibilityRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Súmulas</Typography>
        </Box>
        <Button variant="contained" onClick={() => setRegistrarAberto(true)} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>
          Cadastrar súmula
        </Button>
      </Box>

      {erro && <Alert severity="error" sx={{ mb: 2 }}>{erro}</Alert>}
      {rows && <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(sumula) => sumula.id}
        title="Súmulas finalizadas"
        searchLabel="Buscar súmula"
        emptyMessage="Nenhuma súmula finalizada ainda. Elas aparecem aqui quando o árbitro finaliza."
        minWidth={1080}
      />}
      {aberto && <Detalhe jogoId={aberto} onClose={() => setAberto(null)} />}
      <RegistrarSumula
        open={registrarAberto}
        onClose={() => setRegistrarAberto(false)}
        onSaved={load}
      />
    </>
  );
}
