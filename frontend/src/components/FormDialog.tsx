import { FormEvent, ReactNode } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';

interface Props {
  open: boolean;
  title: string;
  erro?: string;
  submitLabel?: string;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
  children: ReactNode;
}

/** Janela de formulário padrão do painel administrativo. */
export default function FormDialog({ open, title, erro, submitLabel = 'Salvar', maxWidth = 'sm', onClose, onSubmit, children }: Props) {
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(); };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={maxWidth}
      PaperProps={{ sx: { maxHeight: 'calc(100vh - 32px)', borderRadius: 3 } }}
    >
      <form onSubmit={submit}>
        <DialogTitle sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider' }}>
          {title}
        </DialogTitle>
        <DialogContent sx={{ overflowY: 'auto' }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {erro && <Alert severity="error">{erro}</Alert>}
            {children}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ position: 'sticky', bottom: 0, zIndex: 2, bgcolor: 'background.paper', borderTop: '1px solid', borderColor: 'divider', px: 3, py: 2 }}>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained">{submitLabel}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
