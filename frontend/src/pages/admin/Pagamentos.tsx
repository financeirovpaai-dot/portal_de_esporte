import { useEffect, useState } from 'react';
import { Alert, Card, CardContent, Chip, Grid, Typography } from '@mui/material';
import { api, brl, METODO_PAG, STATUS_PAG } from '../../api';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';

export default function Pagamentos() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => { api<any[]>('/pagamentos').then(setRows).catch((e) => setErro(e.message)); }, []);

  const soma = (st: string) => (rows ?? []).filter((p) => p.status === st).reduce((a, p) => a + Number(p.valor), 0);

  const columns: AdminTableColumn<any>[] = [
    {
      id: 'pagador',
      label: 'Pagador',
      value: (pagamento) => pagamento.inscricao?.atleta?.name ??
        pagamento.categoriasEquipe?.[0]?.equipeCategoria?.equipe?.nome ?? '—',
    },
    {
      id: 'competicao',
      label: 'Competição',
      value: (pagamento) => pagamento.inscricao?.categoria?.competicao?.nome ??
        pagamento.categoriasEquipe?.[0]?.equipeCategoria?.categoria?.competicao?.nome ?? '—',
    },
    {
      id: 'categorias',
      label: 'Categoria(s)',
      value: (pagamento) => pagamento.inscricao?.categoria?.nome ??
        pagamento.categoriasEquipe?.map((item: { equipeCategoria: { categoria: { nome: string } } }) =>
          item.equipeCategoria.categoria.nome).join(', ') ?? '—',
    },
    { id: 'metodo', label: 'Método', value: (pagamento) => pagamento.metodo,
      filterOptions: [...new Set((rows ?? []).map((pagamento) => pagamento.metodo))].map((value) => ({ value, label: METODO_PAG[value] ?? value })),
      render: (pagamento) => METODO_PAG[pagamento.metodo] ?? pagamento.metodo },
    { id: 'valor', label: 'Valor', value: (pagamento) => Number(pagamento.valor), align: 'right', render: (pagamento) => brl(pagamento.valor) },
    {
      id: 'status', label: 'Status', value: (pagamento) => pagamento.status,
      filterOptions: [...new Set((rows ?? []).map((pagamento) => pagamento.status))].map((value) => ({ value, label: STATUS_PAG[value]?.label ?? value })),
      render: (pagamento) => <Chip size="small" label={STATUS_PAG[pagamento.status]?.label} color={STATUS_PAG[pagamento.status]?.color} />,
    },
    {
      id: 'dataPagamento', label: 'Pago em', value: (pagamento) => pagamento.dataPagamento ? new Date(pagamento.dataPagamento).getTime() : 0,
      searchValue: (pagamento) => pagamento.dataPagamento ? new Date(pagamento.dataPagamento).toLocaleString('pt-BR') : '',
      render: (pagamento) => pagamento.dataPagamento ? new Date(pagamento.dataPagamento).toLocaleString('pt-BR') : '—',
    },
  ];

  return (
    <>
      <Typography variant="h4" fontWeight={800} gutterBottom>Pagamentos</Typography>
      {erro && <Alert severity="error">{erro}</Alert>}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        {(['PAGO', 'PENDENTE', 'EM_PROCESSAMENTO', 'CANCELADO'] as const).map((st) => (
          <Grid item xs={12} sm={6} md={3} key={st}>
            <Card><CardContent>
              <Typography color="text.secondary">{STATUS_PAG[st].label}</Typography>
              <Typography variant="h5" fontWeight={800}>{brl(soma(st))}</Typography>
            </CardContent></Card>
          </Grid>
        ))}
      </Grid>
      {rows && <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(pagamento) => pagamento.id}
        title="Movimentações financeiras"
        searchLabel="Buscar pagamento"
        emptyMessage="Nenhum pagamento gerado ainda."
        minWidth={900}
      />}
    </>
  );
}
