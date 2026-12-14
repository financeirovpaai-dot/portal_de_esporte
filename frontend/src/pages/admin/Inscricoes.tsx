import { useEffect, useState } from 'react';
import { Alert, Box, Chip, Typography } from '@mui/material';
import { api, brl, STATUS_PAG } from '../../api';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';

export default function Inscricoes() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => { api<any[]>('/inscricoes').then(setRows).catch((e) => setErro(e.message)); }, []);

  const columns: AdminTableColumn<any>[] = [
    { id: 'atleta', label: 'Atleta', value: (inscricao) => inscricao.atleta.name },
    { id: 'competicao', label: 'Competição', value: (inscricao) => inscricao.categoria.competicao.nome },
    { id: 'categoria', label: 'Categoria', value: (inscricao) => inscricao.categoria.nome },
    {
      id: 'pagamento', label: 'Pagamento',
      value: (inscricao) => inscricao.pagamentos[0]?.status ?? 'SEM PAGAMENTO',
      filterOptions: [...new Set((rows ?? []).map((inscricao) => inscricao.pagamentos[0]?.status ?? 'SEM PAGAMENTO'))]
        .map((value) => ({ value, label: value })),
      render: (inscricao) => {
        const pagamento = inscricao.pagamentos[0];
        return pagamento ? <Chip size="small" label={`${STATUS_PAG[pagamento.status]?.label} · ${brl(pagamento.valor)}`} color={STATUS_PAG[pagamento.status]?.color} /> : '—';
      },
    },
    {
      id: 'status', label: 'Inscrição', value: (inscricao) => inscricao.status,
      filterOptions: [...new Set((rows ?? []).map((inscricao) => inscricao.status))].map((value) => ({ value, label: value })),
      render: (inscricao) => <Chip size="small" variant="outlined" label={inscricao.status === 'CONFIRMED' ? 'Efetivada' : inscricao.status === 'CANCELED' ? 'Cancelada' : 'Pendente'} />,
    },
    {
      id: 'createdAt', label: 'Data', value: (inscricao) => new Date(inscricao.createdAt).getTime(),
      searchValue: (inscricao) => new Date(inscricao.createdAt).toLocaleString('pt-BR'),
      render: (inscricao) => new Date(inscricao.createdAt).toLocaleString('pt-BR'),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3 }}>
        <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
        <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Inscrições</Typography>
      </Box>

      {erro && <Alert severity="error" sx={{ mb: 2 }}>{erro}</Alert>}
      {rows && <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(inscricao) => inscricao.id}
        title="Inscrições registradas"
        searchLabel="Buscar inscrição"
        emptyMessage="Nenhuma inscrição realizada ainda."
        minWidth={900}
      />}
    </>
  );
}
