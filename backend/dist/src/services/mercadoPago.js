"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MercadoPagoRequestError = exports.MercadoPagoConfigurationError = void 0;
exports.validarUrlPublicaHttps = validarUrlPublicaHttps;
exports.chaveCriptografiaConfigurada = chaveCriptografiaConfigurada;
exports.criptografarCredencialMercadoPago = criptografarCredencialMercadoPago;
exports.descriptografarCredencialMercadoPago = descriptografarCredencialMercadoPago;
exports.lerConfiguracaoMercadoPago = lerConfiguracaoMercadoPago;
exports.mercadoPagoConfigPersistida = mercadoPagoConfigPersistida;
exports.mercadoPagoConfig = mercadoPagoConfig;
exports.validarContaMercadoPago = validarContaMercadoPago;
exports.criarPixMercadoPagoTeste = criarPixMercadoPagoTeste;
exports.criarPreferenciaMercadoPago = criarPreferenciaMercadoPago;
exports.obterPagamentoMercadoPago = obterPagamentoMercadoPago;
exports.validarAssinaturaWebhook = validarAssinaturaWebhook;
const crypto_1 = require("crypto");
const API_URL = 'https://api.mercadopago.com';
class MercadoPagoConfigurationError extends Error {
}
exports.MercadoPagoConfigurationError = MercadoPagoConfigurationError;
class MercadoPagoRequestError extends Error {
}
exports.MercadoPagoRequestError = MercadoPagoRequestError;
function publicHttpsUrl(value, variable) {
    if (!value)
        throw new MercadoPagoConfigurationError(`Configure ${variable} com uma URL pública HTTPS.`);
    let url;
    try {
        url = new URL(value);
    }
    catch {
        throw new MercadoPagoConfigurationError(`${variable} deve ser uma URL válida.`);
    }
    if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
        throw new MercadoPagoConfigurationError(`${variable} deve usar HTTPS e estar acessível publicamente.`);
    }
    return url;
}
function validarUrlPublicaHttps(value, variable) {
    return publicHttpsUrl(value, variable).toString();
}
function chaveCriptografia(env = process.env) {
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
function chaveCriptografiaConfigurada(env = process.env) {
    const encoded = env.MP_CREDENTIALS_ENCRYPTION_KEY?.trim();
    if (!encoded)
        return false;
    const key = Buffer.from(encoded, 'base64');
    return key.length === 32 && key.toString('base64') === encoded;
}
function criptografarCredencialMercadoPago(value, env = process.env) {
    const iv = (0, crypto_1.randomBytes)(12);
    const cipher = (0, crypto_1.createCipheriv)('aes-256-gcm', chaveCriptografia(env), iv);
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join('.');
}
function descriptografarCredencialMercadoPago(value, env = process.env) {
    const [version, ivEncoded, tagEncoded, ciphertextEncoded, ...extra] = value.split('.');
    if (version !== 'v1' || !ivEncoded || !tagEncoded || !ciphertextEncoded || extra.length) {
        throw new MercadoPagoConfigurationError('Uma credencial salva do Mercado Pago está em formato inválido.');
    }
    const key = chaveCriptografia(env);
    try {
        const decipher = (0, crypto_1.createDecipheriv)('aes-256-gcm', key, Buffer.from(ivEncoded, 'base64'));
        decipher.setAuthTag(Buffer.from(tagEncoded, 'base64'));
        return Buffer.concat([
            decipher.update(Buffer.from(ciphertextEncoded, 'base64')),
            decipher.final(),
        ]).toString('utf8');
    }
    catch {
        throw new MercadoPagoConfigurationError('Não foi possível descriptografar as credenciais. Verifique MP_CREDENTIALS_ENCRYPTION_KEY.');
    }
}
async function lerConfiguracaoMercadoPago(prisma, env = process.env) {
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
async function mercadoPagoConfigPersistida(prisma, env = process.env) {
    const stored = await lerConfiguracaoMercadoPago(prisma, env);
    return mercadoPagoConfig({
        MP_ACCESS_TOKEN: stored.accessToken,
        MP_WEBHOOK_SECRET: stored.webhookSecret,
        APP_URL: stored.appUrl,
        MP_WEBHOOK_URL: stored.webhookUrl,
    });
}
function mercadoPagoConfig(env = process.env) {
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
async function validarContaMercadoPago(config, fetcher = fetch) {
    let response;
    try {
        response = await fetcher(`${API_URL}/users/me`, {
            headers: { Authorization: `Bearer ${config.accessToken}` },
            signal: AbortSignal.timeout(15_000),
        });
    }
    catch {
        throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para validar a conta.');
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.id == null) {
        throw new MercadoPagoRequestError('O Mercado Pago não validou o access token. Confira as credenciais cadastradas.');
    }
    return { id: String(result.id), nickname: result.nickname ?? null };
}
async function criarPixMercadoPagoTeste(config, payerEmail, fetcher = fetch) {
    if (!config.accessToken.startsWith('TEST-')) {
        throw new MercadoPagoConfigurationError('PIX de teste só pode ser criado com um access token TEST do sandbox.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) {
        throw new MercadoPagoRequestError('Informe o e-mail de um usuário de teste comprador do Mercado Pago.');
    }
    let response;
    try {
        response = await fetcher(`${API_URL}/v1/payments`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${config.accessToken}`,
                'Content-Type': 'application/json',
                'X-Idempotency-Key': (0, crypto_1.randomUUID)(),
            },
            body: JSON.stringify({
                transaction_amount: 1,
                description: 'PIX de teste do sistema',
                payment_method_id: 'pix',
                payer: { email: payerEmail },
                notification_url: config.webhookUrl.toString(),
                external_reference: `teste-${(0, crypto_1.randomUUID)()}`,
            }),
            signal: AbortSignal.timeout(15_000),
        });
    }
    catch {
        throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para gerar o PIX de teste.');
    }
    const result = await response.json().catch(() => null);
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
function returnUrl(appUrl, result, target) {
    const url = new URL(target.path, appUrl);
    url.searchParams.set('pagamento', result);
    url.searchParams.set(target.queryKey, target.id);
    return url.toString();
}
async function criarPreferenciaMercadoPago(config, input) {
    const target = input.returnTo ?? (input.inscricaoId
        ? { path: '/minha-area', queryKey: 'inscricaoId', id: input.inscricaoId }
        : null);
    if (!target)
        throw new MercadoPagoRequestError('Não foi informado o destino de retorno do checkout.');
    let response;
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
    }
    catch {
        throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para criar o checkout.');
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.id) {
        throw new MercadoPagoRequestError('O Mercado Pago não conseguiu criar o checkout.');
    }
    const checkoutUrl = config.accessToken.startsWith('TEST-')
        ? result.sandbox_init_point
        : result.init_point;
    if (!checkoutUrl)
        throw new MercadoPagoRequestError('O Mercado Pago não retornou o endereço do checkout.');
    let parsedCheckoutUrl;
    try {
        parsedCheckoutUrl = new URL(checkoutUrl);
    }
    catch {
        throw new MercadoPagoRequestError('O Mercado Pago retornou um endereço de checkout inválido.');
    }
    if (parsedCheckoutUrl.protocol !== 'https:' ||
        !['mercadopago.com', 'mercadopago.com.br'].some((domain) => parsedCheckoutUrl.hostname === domain || parsedCheckoutUrl.hostname.endsWith(`.${domain}`))) {
        throw new MercadoPagoRequestError('O Mercado Pago retornou um endereço de checkout inválido.');
    }
    return { id: result.id, checkoutUrl: parsedCheckoutUrl.toString() };
}
async function obterPagamentoMercadoPago(config, paymentId) {
    let response;
    try {
        response = await fetch(`${API_URL}/v1/payments/${encodeURIComponent(paymentId)}`, {
            headers: { Authorization: `Bearer ${config.accessToken}` },
            signal: AbortSignal.timeout(15_000),
        });
    }
    catch {
        throw new MercadoPagoRequestError('Não foi possível conectar ao Mercado Pago para consultar o pagamento.');
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
        throw new MercadoPagoRequestError('Não foi possível consultar o pagamento no Mercado Pago.');
    }
    return result;
}
function validarAssinaturaWebhook(signatureHeader, requestId, paymentId, secret) {
    if (!signatureHeader || !requestId || !/^\d+$/.test(paymentId) || !/^[\w-]+$/.test(requestId))
        return false;
    const parts = new Map(signatureHeader.split(',').map((part) => {
        const [key, value] = part.trim().split('=');
        return [key, value];
    }));
    const timestamp = parts.get('ts');
    const signature = parts.get('v1');
    if (!timestamp || !/^\d+$/.test(timestamp) || !signature || !/^[a-f\d]{64}$/i.test(signature))
        return false;
    const manifest = `id:${paymentId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
    const expected = (0, crypto_1.createHmac)('sha256', secret).update(manifest).digest();
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && (0, crypto_1.timingSafeEqual)(received, expected);
}
