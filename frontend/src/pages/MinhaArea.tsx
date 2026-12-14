import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, CardContent, Chip, Container, Stack, Typography } from '@mui/material';
import { api, brl, METODO_PAG, STATUS_PAG } from '../api';
import { PublicBar } from './PublicHome';

interface Insc {
  id: string; categoriaId: string; status: 'PENDING' | 'CONFIRMED' | 'CANCELED';
  categoria: { nome: string; competicao: { id: string; nome: string } };
  pagamentos: { id: string; metodo: string; valor: string; status: string; checkoutUrl?: string | null }[];
}

export default function MinhaArea() {
  const [searchParams] = useSearchParams();
  const retornoPagamento = searchParams.get('pagamento');
  const inscricaoRetorno = searchParams.get('inscricaoId');
  const [rows, setRows] = useState<Insc[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = () => api<Insc[]>('/inscricoes/minhas').then(setRows).catch((e) => setErro(e.message));
  useEffect(() => { carregar(); }, []);
  useEffect(() => {
    if (!retornoPagamento || !inscricaoRetorno) return;
    let tentativas = 0;
    const timer = window.setInterval(() => {
      tentativas += 1;
      api<Insc[]>('/inscricoes/minhas').then((inscricoes) => {
        setRows(inscricoes);
        const inscricao = inscricoes.find((item) => item.id === inscricaoRetorno);
        if (inscricao?.status === 'CONFIRMED' || tentativas >= 10) window.clearInterval(timer);
      }).catch((e) => {
        setErro(e.message);
        window.clearInterval(timer);
      });
      if (tentativas >= 10) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [retornoPagamento, inscricaoRetorno]);

  return (
    <>
      <PublicBar />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h4" fontWeight={800} gutterBottom>Minhas inscrições</Typography>
        {erro && <Alert severity="error">{erro}</Alert>}
        {retornoPagamento && (
          <Alert severity={retornoPagamento === 'falhou' ? 'warning' : 'info'} sx={{ mb: 2 }}>
            {retornoPagamento === 'falhou'
              ? 'O checkout informou que o pagamento não foi concluído. Você pode tentar novamente.'
              : 'Retorno recebido. A confirmação da inscrição depende da validação do Mercado Pago e pode levar alguns instantes.'}
          </Alert>
        )}
        {rows?.length === 0 && (
          <Alert severity="info" action={<Button component={Link} to="/" size="small">Ver competições</Button>}>
            Você ainda não tem inscrições.
          </Alert>
        )}
        <Stack spacing={2}>
          {rows?.map((i) => {
            const pg = i.pagamentos[0];
            return (
              <Card key={i.id}>
                <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flexGrow: 1 }}>
                    <Typography variant="h6" fontWeight={700}>{i.categoria.competicao.nome}</Typography>
                    <Typography color="text.secondary">Categoria: {i.categoria.nome}</Typography>
                    {pg && <Typography variant="body2">
                      {(METODO_PAG[pg.metodo] ?? pg.metodo)} — {brl(pg.valor)}
                    </Typography>}
                  </div>
                  {pg && <Chip label={STATUS_PAG[pg.status]?.label} color={STATUS_PAG[pg.status]?.color} />}
                  <Chip label={i.status === 'CONFIRMED' ? 'Inscrição efetivada' : i.status === 'CANCELED' ? 'Cancelada' : 'Aguardando pagamento'}
                    color={i.status === 'CONFIRMED' ? 'success' : i.status === 'CANCELED' ? 'default' : 'warning'} variant="outlined" />
                  {i.status === 'PENDING' && (
                    <Stack direction="row" spacing={1}>
                      {pg?.checkoutUrl
                        ? <Button variant="contained" size="small" component="a" href={pg.checkoutUrl} target="_blank" rel="noopener noreferrer">Continuar pagamento</Button>
                        : <Button variant="contained" size="small" component={Link} to={`/inscricao/${i.categoria.competicao.id}?categoriaId=${i.categoriaId}`}>Pagar</Button>}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      </Container>
    </>
  );
}
