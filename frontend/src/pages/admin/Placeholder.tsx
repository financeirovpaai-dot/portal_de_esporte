import { useLocation } from 'react-router-dom';
import { Alert, Typography } from '@mui/material';
import { MENU } from './AdminLayout';

export default function Placeholder() {
  const { pathname } = useLocation();
  const label = MENU.find(([, p]) => pathname.endsWith(`/${p}`))?.[0] ?? 'Módulo';
  return (
    <>
      <Typography variant="h4" fontWeight={800} gutterBottom>{label}</Typography>
      <Alert severity="info">Tela prevista no MVP — será implementada na próxima etapa.</Alert>
    </>
  );
}
