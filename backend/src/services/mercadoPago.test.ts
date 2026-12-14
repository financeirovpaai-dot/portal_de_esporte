import { createHmac } from 'crypto';
import {
  criarPixMercadoPagoTeste,
  criptografarCredencialMercadoPago,
  descriptografarCredencialMercadoPago,
  MercadoPagoConfig,
  MercadoPagoConfigurationError,
  validarAssinaturaWebhook,
} from './mercadoPago';

const config: MercadoPagoConfig = {
  accessToken: 'TEST-token',
  webhookSecret: 'test-secret',
  appUrl: new URL('https://example.com'),
  webhookUrl: new URL('https://example.com/api/mercadopago/webhook'),
};

describe('validarAssinaturaWebhook', () => {
  const paymentId = '123456789';
  const requestId = 'request-abc_123';
  const timestamp = '1712345678';
  const secret = 'segredo-de-teste';
  const signature = createHmac('sha256', secret)
    .update(`id:${paymentId};request-id:${requestId};ts:${timestamp};`)
    .digest('hex');
  const header = `ts=${timestamp},v1=${signature}`;

  it('aceita assinatura válida do Mercado Pago', () => {
    expect(validarAssinaturaWebhook(header, requestId, paymentId, secret)).toBe(true);
  });

  it('rejeita assinatura alterada, cabeçalhos ausentes ou identificador não numérico', () => {
    expect(validarAssinaturaWebhook(header, 'outro-request', paymentId, secret)).toBe(false);
    expect(validarAssinaturaWebhook(`ts=${timestamp},v1=${'0'.repeat(64)}`, requestId, paymentId, secret)).toBe(false);
    expect(validarAssinaturaWebhook(header, requestId, 'id-inválido', secret)).toBe(false);
  });
});

describe('credenciais do Mercado Pago', () => {
  const env = { MP_CREDENTIALS_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') };

  it('criptografa e descriptografa credenciais com autenticação', () => {
    const encrypted = criptografarCredencialMercadoPago('TEST-access-token', env);
    expect(encrypted).not.toContain('TEST-access-token');
    expect(descriptografarCredencialMercadoPago(encrypted, env)).toBe('TEST-access-token');

    const parts = encrypted.split('.');
    parts[3] = Buffer.from('alterado').toString('base64');
    expect(() => descriptografarCredencialMercadoPago(parts.join('.'), env)).toThrow(MercadoPagoConfigurationError);
  });

  it('rejeita uma chave de criptografia ausente ou fora do tamanho exigido', () => {
    expect(() => criptografarCredencialMercadoPago('token', {})).toThrow(MercadoPagoConfigurationError);
    expect(() => criptografarCredencialMercadoPago('token', { MP_CREDENTIALS_ENCRYPTION_KEY: 'curta' }))
      .toThrow(MercadoPagoConfigurationError);
  });
});

describe('criarPixMercadoPagoTeste', () => {
  it('não envia pagamentos de teste com credenciais de produção', async () => {
    const fetcher: typeof fetch = async () => new Response('{}', { status: 200 });
    await expect(criarPixMercadoPagoTeste({ ...config, accessToken: 'APP_USR-live-token' }, 'buyer@test.com', fetcher))
      .rejects.toThrow(MercadoPagoConfigurationError);
  });

  it('cria um PIX sandbox de valor fixo e retorna os dados de pagamento', async () => {
    let requestBody: Record<string, unknown> | null = null;
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        id: 12345,
        status: 'pending',
        point_of_interaction: {
          transaction_data: {
            qr_code: 'pix-copia-cola',
            qr_code_base64: 'cXItY29kZQ==',
            ticket_url: 'https://www.mercadopago.com.br/test-payment',
          },
        },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } });
    };

    const result = await criarPixMercadoPagoTeste(config, 'buyer@test.com', fetcher);

    expect(requestBody).toMatchObject({
      transaction_amount: 1,
      payment_method_id: 'pix',
      payer: { email: 'buyer@test.com' },
    });
    expect(result).toEqual({
      id: '12345',
      status: 'pending',
      qrCode: 'pix-copia-cola',
      qrCodeBase64: 'cXItY29kZQ==',
      ticketUrl: 'https://www.mercadopago.com.br/test-payment',
    });
  });
});
