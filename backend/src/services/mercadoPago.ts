import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { PrismaClient } from '@prisma/client';

const API_URL = 'https://api.mercadopago.com';

export class MercadoPagoConfigurationError extends Error {}
export class MercadoPagoRequestError extends Error {}

export interface MercadoPagoConfig {
  accessToken: string;
  webhookSecret: string;
  appUrl: URL;
  webhookUrl: URL;
}

export interface MercadoPagoPayment {
  id: string | number;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
  status?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  date_approved?: string | null;
}

export interface MercadoPagoStoredSettings {
  accessToken: string;
  webhookSecret: string;
  appUrl: string;
  webhookUrl: string;
}

export interface MercadoPagoPixTest {
  id: string;
  status: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
}

function publicHttpsUrl(value: string | undefined, variable: string): URL {
  if (!value) throw new MercadoPagoConfigurationError(`Configure ${variable} com uma URL pública HTTPS.`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new MercadoPagoConfigurationError(`${variable} deve ser uma URL válida.`);
  }
  if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new MercadoPagoConfigurationError(`${variable} deve usar HTTPS e estar acessível publicamente.`);
  }
  return url;
}

export function validarUrlPublicaHttps(value: string, variable: string): string {
  return publicHttpsUrl(value, variable).toString();
}

function chaveCriptografia(env: NodeJS.ProcessEnv = process.env): Buffer {
  const encoded = env.MP_CREDENTIALS_ENCRYPTION_KEY?.trim();
  if (!encoded) {
    throw new MercadoPagoConfigurationError('Configure MP_CREDENTIALS_ENCRYPTION_KEY no servidor para salvar credenciais com segurança.');
  }
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32 || key.toString('base64') !== encoded) {
    throw new MercadoPagoConfigurationError('MP_CREDENTIALS_ENCRYPTION_KEY deve ser uma chave base64 válida de 32 bytes.');
  }
  return key;
}

export function chaveCriptografiaConfigurada(env: NodeJS.ProcessEnv = process.env): boolean {
  const encoded = env.MP_CREDENTIALS_ENCRYPTION_KEY?.trim();
  if (!encoded) return false;
  const key = Buffer.from(encoded, 'base64');
  return key.length === 32 && key.toString('base64') === encoded;
}

export function criptografarCredencialMercadoPago(value: string, env: NodeJS.ProcessEnv = process.env): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', chaveCriptografia(env), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join('.');
}

export function descriptografarCredencialMercadoPago(value: string, env: NodeJS.ProcessEnv = process.env): string {
  const [version, ivEncoded, tagEncoded, ciphertextEncoded, ...extra] = value.split('.');
  if (version !== 'v1' || !ivEncoded || !tagEncoded || !ciphertextEncoded || extra.length) {
    throw new MercadoPagoConfigurationError('Uma credencial salva do Mercado Pago está em formato inválido.');
  }
  const key = chaveCriptografia(env);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivEncoded, 'base64'));
    decipher.setAuthTag(Buffer.from(tagEncoded, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextEncoded, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new MercadoPagoConfigurationError('Não foi possível descriptografar as credenciais. Verifique MP_CREDENTIALS_ENCRYPTION_KEY.');
  }
}

export async function lerConfiguracaoMercadoPago(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MercadoPagoStoredSettings> {
  const stored = await prisma.configuracaoMercadoPago.findUnique({ where: { id: 'principal' } });
  return {
    accessToken: stored?.accessTokenCiphertext
      ? descriptografarCredencialMercadoPago(stored.accessTokenCiphertext, env)
      : env.MP_ACCESS_TOKEN?.trim() ?? '',
    webhookSecret: stored?.webhookSecretCiphertext
      ? descriptografarCredencialMercadoPago(stored.webhookSecretCiphertext, env)
      : env.MP_WEBHOOK_SECRET?.trim() ?? '',
    appUrl: stored?.appUrl?.trim() || env.APP_URL?.trim() || '',
    webhookUrl: stored?.webhookUrl?.trim() || env.MP_WEBHOOK_URL?.trim() || '',
  };
}

export async function mercadoPagoConfigPersistida(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MercadoPagoConfig> {
  const stored = await lerConfiguracaoMercadoPago(prisma, env);
  return mercadoPagoConfig({
    MP_ACCESS_TOKEN: stored.accessToken,
    MP_WEBHOOK_SECRET: stored.webhookSecret,
    APP_URL: stored.appUrl,
    MP_WEBHOOK_URL: stored.webhookUrl,
  });
}

export function mercadoPagoConfig(env: NodeJS.ProcessEnv = process.env): MercadoPagoConfig {
  const accessToken = env.MP_ACCESS_TOKEN?.trim();
  const webhookSecret = env.MP_WEBHOOK_SECRET?.trim();
  if (!accessToken || !webhookSecret) {
    throw new MercadoPagoConfigurationError('Configure MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET para habilitar pagamentos.');
  }

  return {
    accessToken,
    webhookSecret,
    appUrl: publicHttpsUrl(env.APP_URL, 'APP_URL'),
    webhookUrl: publicHttpsUrl(env.MP_WEBHOOK_URL, 'MP_WEBHOOK_URL'),
  };
}

export async function validarContaMercadoPago(
  config: MercadoPagoConfig,
  fetcher: typeof fetch = fetch,
): Promise<{ id: string; nickname: string | null }> {
  let response: Response;
  try {
    response = await fetcher(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${config.accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para validar a conta.');
  }
  const result = await response.json().catch(() => null) as { id?: string | number; nickname?: string } | null;
  if (!response.ok || result?.id == null) {
    throw new MercadoPagoRequestError('O Mercado Pago não validou o access token. Confira as credenciais cadastradas.');
  }
  return { id: String(result.id), nickname: result.nickname ?? null };
}

export async function criarPixMercadoPagoTeste(
  config: MercadoPagoConfig,
  payerEmail: string,
  fetcher: typeof fetch = fetch,
): Promise<MercadoPagoPixTest> {
  if (!config.accessToken.startsWith('TEST-')) {
    throw new MercadoPagoConfigurationError('PIX de teste só pode ser criado com um access token TEST do sandbox.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) {
    throw new MercadoPagoRequestError('Informe o e-mail de um usuário de teste comprador do Mercado Pago.');
  }

  let response: Response;
  try {
    response = await fetcher(`${API_URL}/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({
        transaction_amount: 1,
        description: 'PIX de teste do sistema',
        payment_method_id: 'pix',
        payer: { email: payerEmail },
        notification_url: config.webhookUrl.toString(),
        external_reference: `teste-${randomUUID()}`,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para gerar o PIX de teste.');
  }

  const result = await response.json().catch(() => null) as {
    id?: string | number;
    status?: string;
    message?: string;
    point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } };
  } | null;
  const transaction = result?.point_of_interaction?.transaction_data;
  if (!response.ok || result?.id == null || !transaction?.qr_code || !transaction.qr_code_base64) {
    throw new MercadoPagoRequestError(result?.message
      ? `O Mercado Pago recusou o PIX de teste: ${result.message}`
      : 'O Mercado Pago não retornou os dados do PIX de teste.');
  }

  return {
    id: String(result.id),
    status: result.status ?? 'pending',
    qrCode: transaction.qr_code,
    qrCodeBase64: transaction.qr_code_base64,
    ticketUrl: transaction.ticket_url ?? null,
  };
}

type MercadoPagoReturnTarget = {
  path: '/minha-area' | '/equipe/categorias';
  queryKey: 'inscricaoId' | 'equipeId';
  id: string;
};

function returnUrl(appUrl: URL, result: 'aprovado' | 'pendente' | 'falhou', target: MercadoPagoReturnTarget): string {
  const url = new URL(target.path, appUrl);
  url.searchParams.set('pagamento', result);
  url.searchParams.set(target.queryKey, target.id);
  return url.toString();
}

export async function criarPreferenciaMercadoPago(
  config: MercadoPagoConfig,
  input: {
    pagamentoId: string;
    inscricaoId?: string;
    returnTo?: MercadoPagoReturnTarget;
    titulo: string;
    valor: number;
    nome: string;
    email: string;
  },
): Promise<{ id: string; checkoutUrl: string }> {
  const target = input.returnTo ?? (input.inscricaoId
    ? { path: '/minha-area' as const, queryKey: 'inscricaoId' as const, id: input.inscricaoId }
    : null);
  if (!target) throw new MercadoPagoRequestError('Não foi informado o destino de retorno do checkout.');

  let response: Response;
  try {
    response = await fetch(`${API_URL}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{
          id: input.pagamentoId,
          title: input.titulo,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: input.valor,
        }],
        payer: { name: input.nome, email: input.email },
        payment_methods: { excluded_payment_types: [{ id: 'ticket' }] },
        back_urls: {
          success: returnUrl(config.appUrl, 'aprovado', target),
          pending: returnUrl(config.appUrl, 'pendente', target),
          failure: returnUrl(config.appUrl, 'falhou', target),
        },
        auto_return: 'approved',
        notification_url: config.webhookUrl.toString(),
        external_reference: input.pagamentoId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para criar o checkout.');
  }

  const result = await response.json().catch(() => null) as {
    id?: string;
    init_point?: string;
    sandbox_init_point?: string;
  } | null;
  if (!response.ok || !result?.id) {
    throw new MercadoPagoRequestError('O Mercado Pago não conseguiu criar o checkout.');
  }

  const checkoutUrl = config.accessToken.startsWith('TEST-')
    ? result.sandbox_init_point
    : result.init_point;
  if (!checkoutUrl) throw new MercadoPagoRequestError('O Mercado Pago não retornou o endereço do checkout.');

  let parsedCheckoutUrl: URL;
  try {
    parsedCheckoutUrl = new URL(checkoutUrl);
  } catch {
    throw new MercadoPagoRequestError('O Mercado Pago retornou um endereço de checkout inválido.');
  }
  if (parsedCheckoutUrl.protocol !== 'https:' ||
    !['mercadopago.com', 'mercadopago.com.br'].some((domain) => parsedCheckoutUrl.hostname === domain || parsedCheckoutUrl.hostname.endsWith(`.${domain}`))) {
    throw new MercadoPagoRequestError('O Mercado Pago retornou um endereço de checkout inválido.');
  }

  return { id: result.id, checkoutUrl: parsedCheckoutUrl.toString() };
}

export async function obterPagamentoMercadoPago(config: MercadoPagoConfig, paymentId: string): Promise<MercadoPagoPayment> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${config.accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para consultar o pagamento.');
  }
  const result = await response.json().catch(() => null) as MercadoPagoPayment | null;
  if (!response.ok || !result) {
    throw new MercadoPagoRequestError('Não foi possível consultar o pagamento no Mercado Pago.');
  }
  return result;
}

export function validarAssinaturaWebhook(
  signatureHeader: string | undefined,
  requestId: string | undefined,
  paymentId: string,
  secret: string,
): boolean {
  if (!signatureHeader || !requestId || !/^\d+$/.test(paymentId) || !/^[\w-]+$/.test(requestId)) return false;
  const parts = new Map(signatureHeader.split(',').map((part) => {
    const [key, value] = part.trim().split('=');
    return [key, value];
  }));
  const timestamp = parts.get('ts');
  const signature = parts.get('v1');
  if (!timestamp || !/^\d+$/.test(timestamp) || !signature || !/^[a-f\d]{64}$/i.test(signature)) return false;

  const manifest = `id:${paymentId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
