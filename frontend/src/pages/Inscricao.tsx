import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert, Button, Card, CardContent, Container, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { api, brl } from '../api';
import { PublicBar } from './PublicHome';

interface Categoria { id: string; nome: string; valorInscricao: string }
interface Comp { id: string; nome: string; descricao?: string; categorias: Categoria[] }

export default function Inscricao() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const categoriaInicial = searchParams.get('categoriaId');
  const [comp, setComp] = useState<Comp | null>(null);
  const [categoriaId, setCategoriaId] = useState('');
  const [inscricaoId, setInscricaoId] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api<Comp>(`/competicoes/${id}`).then((c) => {
      setComp(c);
      setCategoriaId(c.categorias.find((categoria) => categoria.id === categoriaInicial)?.id ?? c.categorias[0]?.id ?? '');
    }).catch((e) => setErro(e.message));
  }, [id, categoriaInicial]);

  const categoria = comp?.categorias.find((c) => c.id === categoriaId);

  const pagar = async () => {
    setErro('');
    setOcupado(true);
    try {
      let iid = inscricaoId;
      if (!iid) {
        try {
          iid = (await api<{ id: string }>('/inscricoes', { method: 'POST', body: JSON.stringify({ categoriaId }) })).id;
        } catch (e) {
          // 409: já existe inscrição pendente nessa categoria — segue para o pagamento dela.
          const r = await api<any[]>('/inscricoes/minhas');
          const ex = r.find((i) => i.categoriaId === categoriaId && i.status !== 'CANCELED');
          if (!ex || ex.status === 'CONFIRMED') throw e;
          iid = ex.id;
        }
        setInscricaoId(iid);
      }
      const r = await api<{ checkoutUrl: string }>(`/inscricoes/${iid}/pagamento`, { method: 'POST', body: '{}' });
      window.location.assign(r.checkoutUrl);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <PublicBar />
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Button component={Link} to="/">← Voltar</Button>
        <Typography variant="h4" fontWeight={800} sx={{ my: 2 }}>Inscrição</Typography>
        {erro && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
        {comp && (
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={700}>{comp.nome}</Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>{comp.descricao}</Typography>

              <Stack spacing={2}>
                <TextField select label="Categoria" value={categoriaId} onChange={(e) => {
                  setCategoriaId(e.target.value);
                  setInscricaoId(null);
                }}>
                  {comp.categorias.map((c) => <MenuItem key={c.id} value={c.id}>{c.nome} — {brl(c.valorInscricao)}</MenuItem>)}
                </TextField>
                <Typography variant="h5" fontWeight={800}>Total: {categoria ? brl(categoria.valorInscricao) : '—'}</Typography>
                <Alert severity="info">
                  O pagamento será concluído no Mercado Pago. Lá você poderá escolher Pix ou cartão de crédito/débito.
                </Alert>
                <Button variant="contained" size="large" disabled={!categoria || ocupado} onClick={pagar}>
                  {ocupado ? 'Preparando pagamento...' : 'Confirmar inscrição e pagar'}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        )}
      </Container>
    </>
  );
}
