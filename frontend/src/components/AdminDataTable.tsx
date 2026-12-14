import { ReactNode, useMemo, useState } from 'react';
import {
  Box, Dialog, DialogContent, DialogTitle, Divider, IconButton, MenuItem, Paper, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination,
  TableSortLabel, TextField, Tooltip, Typography,
} from '@mui/material';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';

export interface AdminTableColumn<T> {
  id: string;
  label: string;
  value: (row: T) => string | number | null | undefined;
  searchValue?: (row: T) => unknown;
  render?: (row: T) => ReactNode;
  filterOptions?: Array<{ value: string; label: string }>;
  align?: 'left' | 'center' | 'right';
  minWidth?: number;
  sortable?: boolean;
}

interface Props<T> {
  rows: T[];
  columns: AdminTableColumn<T>[];
  rowKey: (row: T) => string;
  title?: string;
  emptyMessage?: string;
  searchLabel?: string;
  minWidth?: number;
}

function normalized(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).toLocaleLowerCase('pt-BR').trim();
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return normalized(a).localeCompare(normalized(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

export default function AdminDataTable<T>({
  rows,
  columns,
  rowKey,
  title,
  emptyMessage = 'Nenhum registro encontrado.',
  searchLabel = 'Buscar registros',
  minWidth = 720,
}: Props<T>) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortColumn, setSortColumn] = useState(columns[0]?.id ?? '');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [detailRow, setDetailRow] = useState<T | null>(null);
  const displayColumns: AdminTableColumn<T>[] = columns.some((column) => column.id === 'acoes')
    ? columns
    : [
      ...columns,
      {
        id: 'acoes',
        label: 'Ações',
        value: () => '',
        sortable: false,
        align: 'right',
        render: (row) => (
          <Tooltip title="Visualizar detalhes">
            <IconButton aria-label="Visualizar detalhes" size="small" onClick={() => setDetailRow(row)}>
              <VisibilityRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      },
    ];

  const visibleRows = useMemo(() => {
    const query = normalized(search);
    const filtered = rows.filter((row) => {
      const matchesSearch = !query || columns.some((column) => {
        const value = column.searchValue ? column.searchValue(row) : column.value(row);
        return normalized(value).includes(query);
      });
      const matchesFilters = columns.every((column) => {
        const filter = filters[column.id];
        return !filter || normalized(column.value(row)) === normalized(filter);
      });
      return matchesSearch && matchesFilters;
    });

    const selectedColumn = columns.find((column) => column.id === sortColumn);
    if (!selectedColumn) return filtered;
    return [...filtered].sort((a, b) => {
      const result = compareValues(selectedColumn.value(a), selectedColumn.value(b));
      return sortDirection === 'asc' ? result : -result;
    });
  }, [columns, filters, rows, search, sortColumn, sortDirection]);

  const pageRows = useMemo(
    () => visibleRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [page, rowsPerPage, visibleRows],
  );

  const changeFilter = (columnId: string, value: string) => {
    setFilters((current) => ({ ...current, [columnId]: value }));
    setPage(0);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  const changeRowsPerPage = (value: number) => {
    setRowsPerPage(value);
    setPage(0);
  };

  const changeSort = (columnId: string) => {
    if (sortColumn === columnId) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(columnId);
      setSortDirection('asc');
    }
  };

  return (
    <>
    <Paper sx={{ borderRadius: 4, overflow: 'hidden', border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 18px 36px rgba(15,23,42,0.06)' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          {title && <Typography variant="h6" fontWeight={800}>{title}</Typography>}
          <Typography variant="body2" color="text.secondary">
            {visibleRows.length} de {rows.length} {rows.length === 1 ? 'registro' : 'registros'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1.5, flexGrow: 1 }}>
          {columns.filter((column) => column.filterOptions?.length).map((column) => (
            <TextField
              key={column.id}
              select
              size="small"
              label={column.label}
              value={filters[column.id] ?? ''}
              onChange={(event) => changeFilter(column.id, event.target.value)}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="">Todos</MenuItem>
              {column.filterOptions?.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </TextField>
          ))}
          <TextField
            size="small"
            label={searchLabel}
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            sx={{ width: { xs: '100%', sm: 220 } }}
          />
        </Box>
      </Box>
      <TableContainer>
        <Table sx={{ minWidth }}>
          <TableHead sx={{ background: '#f8fafc' }}>
            <TableRow>
              {displayColumns.map((column) => (
                <TableCell key={column.id} align={column.align} sx={{ fontWeight: 800, minWidth: column.minWidth }}>
                  {column.sortable === false ? column.label : (
                    <TableSortLabel
                      active={sortColumn === column.id}
                      direction={sortColumn === column.id ? sortDirection : 'asc'}
                      onClick={() => changeSort(column.id)}
                    >
                      {column.label}
                    </TableSortLabel>
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((row) => (
              <TableRow key={rowKey(row)} hover>
                {displayColumns.map((column) => (
                  <TableCell key={column.id} align={column.align}>
                    {column.render ? column.render(row) : column.value(row) ?? '—'}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {visibleRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={displayColumns.length} sx={{ py: 6, textAlign: 'center' }}>
                  <Typography color="text.secondary">{emptyMessage}</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={visibleRows.length}
        page={page}
        onPageChange={(_, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(event) => changeRowsPerPage(Number(event.target.value))}
        rowsPerPageOptions={[5, 10, 25, 50, 100]}
        labelRowsPerPage="Linhas por página:"
        labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count !== -1 ? count : `mais de ${to}`}`}
        sx={{ borderTop: '1px solid rgba(15,23,42,0.06)' }}
      />
    </Paper>
    <Dialog open={detailRow !== null} onClose={() => setDetailRow(null)} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 800 }}>Detalhes do registro</DialogTitle>
      <DialogContent>
        <Stack divider={<Divider flexItem />} spacing={1.5}>
          {detailRow !== null && columns.filter((column) => column.id !== 'acoes').map((column) => (
            <Box key={column.id}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>{column.label}</Typography>
              <Typography component="div" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>
                {column.render ? column.render(detailRow) : column.value(detailRow) ?? '—'}
              </Typography>
            </Box>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
    </>
  );
}
