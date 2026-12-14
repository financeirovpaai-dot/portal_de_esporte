import { useEffect, useState } from 'react';
import { Alert, Typography } from '@mui/material';
import { api } from '../../api';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';

interface Item {
  id: string; placarA: number; placarB: number; dataFim?: string;
  jogo: { local?: string; equipeA: { nome: string }; equipeB: { nome: string }; competicao: { nome: string }; categoria: { nome: string } };
}

export default function Resultados() {
  const [rows, setRows] = useState<Item[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => { api<Item[]>('/resultados').then(setRows).catch((e) => setErro(e.message)); }, []);

  const columns: AdminTableColumn<Item>[] = [
    { id: 'competicao', label: 'Competição', value: (resultado) => resultado.jogo.competicao.nome },
    { id: 'categoria', label: 'Categoria', value: (resultado) => resultado.jogo.categoria.nome },
    { id: 'equipeA', label: 'Mandante', value: (resultado) => resultado.jogo.equipeA?.nome },
    {
      id: 'placar', label: 'Placar', value: (resultado) => `${resultado.placarA} × ${resultado.placarB}`,
      render: (resultado) => <Typography fontWeight={800}>{resultado.placarA} × {resultado.placarB}</Typography>,
      align: 'center',
    },
    { id: 'equipeB', label: 'Visitante', value: (resultado) => resultado.jogo.equipeB?.nome },
    { id: 'local', label: 'Local', value: (resultado) => resultado.jogo.local },
    {
      id: 'dataFim', label: 'Encerrado em', value: (resultado) => resultado.dataFim ? new Date(resultado.dataFim).getTime() : 0,
      searchValue: (resultado) => resultado.dataFim ? new Date(resultado.dataFim).toLocaleString('pt-BR') : '',
      render: (resultado) => resultado.dataFim ? new Date(resultado.dataFim).toLocaleString('pt-BR') : '—',
    },
  ];

  return (
    <>
      <Typography variant="h4" fontWeight={800} gutterBottom>Resultados</Typography>
      {erro && <Alert severity="error">{erro}</Alert>}
      {rows && <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(resultado) => resultado.id}
        title="Resultados finalizados"
        searchLabel="Buscar resultado"
        emptyMessage="Nenhum resultado ainda. Eles aparecem quando o árbitro finaliza a súmula."
        minWidth={980}
      />}
    </>
  );
}
