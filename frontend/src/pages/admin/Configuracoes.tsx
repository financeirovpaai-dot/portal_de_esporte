import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Grid, Stack, TextField, Typography,
} from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import PaymentsRounded from '@mui/icons-material/PaymentsRounded';
import SaveRounded from '@mui/icons-material/SaveRounded';
import VerifiedUserRounded from '@mui/icons-material/VerifiedUserRounded';
import { api } from '../../api';

interface Configuracao {
  accessTokenConfigured: boolean;
  webhookSecretConfigured: boolean;
  accessTokenMode: 'sandbox' | 'production' | null;
  appUrl: string;
  webhookUrl: string;
  readyForPayments: boolean;
  encryptionReady: boolean;
}

interface PixTeste {
  id: string;
  status: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
}

export default function Configuracoes() {
  const [config, setConfig] = useState<Configuracao | null>(null);
  const [appUrl, setAppUrl] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [pix, setPix] = useState<PixTeste | null>(null);
  const [conexao, setConexao] = useState<{ id: string; nickname: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [creatingPix, setCreatingPix] = useState(false);
  const [copied, setCopied] = useState(false);
  const [erro, setErro] = useState('');
  const [erroConexao, setErroConexao] = useState('');
  const [erroTransacao, setErroTransacao] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    api<Configuracao>('/mercadopago/config')
      .then((data) => {
        setConfig(data);
        setAppUrl(data.appUrl);
        setWebhookUrl(data.webhookUrl);
      })
      .catch((error) => setErro((error as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const hasUnsavedChanges = Boolean(
    accessToken.trim() || webhookSecret.trim() ||
    (config && (appUrl !== config.appUrl || webhookUrl !== config.webhookUrl)),
  );

  const salvar = async () => {
    setErro('');
    setSucesso('');
    setSaving(true);
    try {
      const atualizado = await api<Configuracao>('/mercadopago/config', {
        method: 'PUT',
        body: JSON.stringify({ accessToken, webhookSecret, appUrl, webhookUrl }),
      });
      setConfig(atualizado);
      setAccessToken('');
      setWebhookSecret('');
      setSucesso('Configuração do Mercado Pago salva com segurança.');
    } catch (error) {
      setErro((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const testarConexao = async () => {
    setErroConexao('');
    setConexao(null);
    setTesting(true);
    try {
      setConexao(await api<{ id: string; nickname: string | null }>('/mercadopago/test/connection', { method: 'POST', body: '{}' }));
    } catch (error) {
      setErroConexao((error as Error).message);
    } finally {
      setTesting(false);
    }
  };

  const gerarPix = async () => {
    setErroTransacao('');
    setPix(null);
    setCopied(false);
    setCreatingPix(true);
    try {
      setPix(await api<PixTeste>('/mercadopago/test/pix', {
        method: 'POST',
        body: JSON.stringify({ payerEmail }),
      }));
    } catch (error) {
      setErroTransacao((error as Error).message);
    } finally {
      setCreatingPix(false);
    }
  };

  const copiarPix = async () => {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.qrCode);
      setCopied(true);
    } catch {
      setErroTransacao('Não foi possível copiar o código PIX neste navegador.');
    }
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>SISTEMA</Typography>
        <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Configurações</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>Conecte a conta Mercado Pago e valide pagamentos sem precisar alterar arquivos do servidor.</Typography>
      </Box>

      {erro && <Alert severity="error" sx={{ mb: 2 }}>{erro}</Alert>}
      {sucesso && <Alert severity="success" sx={{ mb: 2 }}>{sucesso}</Alert>}
      {!config?.encryptionReady && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Para salvar credenciais, o servidor precisa ter a variável MP_CREDENTIALS_ENCRYPTION_KEY configurada com uma chave aleatória base64 de 32 bytes.
        </Alert>
      )}
      {config && !config.readyForPayments && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Complete as credenciais e as URLs públicas HTTPS para habilitar os pagamentos.
        </Alert>
      )}

      <Card sx={{ mb: 3, borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1} sx={{ mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight={800}>Conta Mercado Pago</Typography>
              <Typography variant="body2" color="text.secondary">Credenciais são criptografadas no banco e nunca são exibidas novamente.</Typography>
            </Box>
            <Chip
              label={!config?.accessTokenConfigured ? 'Não configurado' : config.accessTokenMode === 'sandbox' ? 'Sandbox / teste' : 'Produção'}
              color={!config?.accessTokenConfigured ? 'default' : config.accessTokenMode === 'sandbox' ? 'warning' : 'success'}
              variant="outlined"
            />
          </Stack>

          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                type="password"
                autoComplete="new-password"
                label="Access token"
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                helperText={config?.accessTokenConfigured
                  ? 'Já existe um token salvo. Deixe em branco para mantê-lo; use TEST- para sandbox ou APP_USR- para produção.'
                  : 'Use um token TEST- para sandbox ou APP_USR- para produção.'}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                type="password"
                autoComplete="new-password"
                label="Segredo de assinatura do webhook"
                value={webhookSecret}
                onChange={(event) => setWebhookSecret(event.target.value)}
                helperText={config?.webhookSecretConfigured ? 'Já existe um segredo salvo. Deixe em branco para mantê-lo.' : 'Copie o segredo de assinatura dos webhooks nas configurações da aplicação Mercado Pago.'}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="url"
                label="URL pública do sistema"
                value={appUrl}
                onChange={(event) => setAppUrl(event.target.value)}
                placeholder="https://seu-dominio.com"
                helperText="Usada nos links de retorno após o checkout."
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="url"
                label="URL pública do webhook"
                value={webhookUrl}
                onChange={(event) => setWebhookUrl(event.target.value)}
                placeholder="https://seu-dominio.com/api/mercadopago/webhook"
                helperText="Cadastre esta URL também na aplicação Mercado Pago."
              />
            </Grid>
          </Grid>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2.5 }}>
            <Button
              variant="contained"
              onClick={salvar}
              disabled={saving || !config?.encryptionReady}
              startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveRounded />}
            >
              Salvar configuração
            </Button>
            <Button
              variant="outlined"
              onClick={testarConexao}
              disabled={testing || !config?.readyForPayments || hasUnsavedChanges}
              startIcon={testing ? <CircularProgress size={18} /> : <VerifiedUserRounded />}
            >
              Validar credenciais
            </Button>
          </Stack>
          {conexao && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Conta conectada{conexao.nickname ? `: ${conexao.nickname}` : ''} (ID ${conexao.id}).
            </Alert>
          )}
          {erroConexao && <Alert severity="error" sx={{ mt: 2 }}>{erroConexao}</Alert>}
          {hasUnsavedChanges && (
            <Alert severity="info" sx={{ mt: 2 }}>Salve as alterações antes de testar as credenciais ou gerar um PIX.</Alert>
          )}
        </CardContent>
      </Card>

      <Card sx={{ borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <PaymentsRounded color="primary" />
            <Typography variant="h6" fontWeight={800}>Testar transação PIX</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Gera um PIX sandbox de R$ 1,00. Nenhuma cobrança real é criada. Use um usuário de teste comprador do Mercado Pago.
          </Typography>
          {config?.accessTokenMode !== 'sandbox' ? (
            <Alert severity="info">Para gerar um PIX de teste, salve primeiro um access token TEST- do sandbox.</Alert>
          ) : (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'flex-start' }}>
              <TextField
                fullWidth
                type="email"
                label="E-mail do comprador de teste"
                value={payerEmail}
                onChange={(event) => setPayerEmail(event.target.value)}
                helperText="Use o e-mail de um usuário de teste comprador da sua conta Mercado Pago."
              />
              <Button
                variant="contained"
                onClick={gerarPix}
                disabled={creatingPix || !config.readyForPayments || hasUnsavedChanges || !payerEmail.trim()}
                startIcon={creatingPix ? <CircularProgress size={18} color="inherit" /> : <PaymentsRounded />}
                sx={{ minWidth: 190, minHeight: 56 }}
              >
                Gerar PIX de teste
              </Button>
            </Stack>
          )}

          {erroTransacao && <Alert severity="error" sx={{ mt: 2 }}>{erroTransacao}</Alert>}
          {pix && (
            <Box sx={{ mt: 3, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
              <Alert severity="success" sx={{ mb: 2 }}>
                PIX sandbox criado · status {pix.status} · referência {pix.id}
              </Alert>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="center">
                <Box
                  component="img"
                  src={`data:image/png;base64,${pix.qrCodeBase64}`}
                  alt="QR Code PIX de teste"
                  sx={{ width: 220, height: 220, objectFit: 'contain', border: '1px solid', borderColor: 'divider' }}
                />
                <Stack spacing={1.5} sx={{ width: '100%' }}>
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    label="PIX copia e cola"
                    value={pix.qrCode}
                    InputProps={{ readOnly: true }}
                  />
                  <Button variant="outlined" startIcon={<ContentCopyRounded />} onClick={copiarPix}>
                    {copied ? 'Código copiado' : 'Copiar código PIX'}
                  </Button>
                  {pix.ticketUrl && (
                    <Button component="a" href={pix.ticketUrl} target="_blank" rel="noreferrer">
                      Abrir pagamento de teste
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
