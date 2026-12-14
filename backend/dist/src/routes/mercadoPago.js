"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const mercadoPago_1 = require("../services/mercadoPago");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const texto = (value) => typeof value === 'string' && value.trim() ? value.trim() : null;
const idNumerico = (value) => {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0)
        return String(value);
    return texto(value);
};
function resumoConfiguracao(settings) {
    const accessTokenConfigured = Boolean(settings.accessToken);
    let readyForPayments = false;
    try {
        (0, mercadoPago_1.mercadoPagoConfig)({
            MP_ACCESS_TOKEN: settings.accessToken,
            MP_WEBHOOK_SECRET: settings.webhookSecret,
            APP_URL: settings.appUrl,
            MP_WEBHOOK_URL: settings.webhookUrl,
        });
        readyForPayments = true;
    }
    catch (error) {
        if (!(error instanceof mercadoPago_1.MercadoPagoConfigurationError))
            throw error;
    }
    return {
        accessTokenConfigured,
        webhookSecretConfigured: Boolean(settings.webhookSecret),
        accessTokenMode: settings.accessToken.startsWith('TEST-')
            ? 'sandbox'
            : accessTokenConfigured ? 'production' : null,
        appUrl: settings.appUrl,
        webhookUrl: settings.webhookUrl,
        readyForPayments,
        encryptionReady: (0, mercadoPago_1.chaveCriptografiaConfigurada)(),
    };
}
router.get('/config', (0, auth_1.authorize)('admin'), async (_req, res, next) => {
    try {
        res.json(resumoConfiguracao(await (0, mercadoPago_1.lerConfiguracaoMercadoPago)(prisma)));
    }
    catch (error) {
        next(error);
    }
});
router.put('/config', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({ message: 'Informe os dados da configuração do Mercado Pago.' });
        }
        for (const field of ['accessToken', 'webhookSecret', 'appUrl', 'webhookUrl']) {
            if (req.body[field] !== undefined && typeof req.body[field] !== 'string') {
                return res.status(400).json({ message: `O campo ${field} deve ser um texto válido.` });
            }
        }
        const atual = await (0, mercadoPago_1.lerConfiguracaoMercadoPago)(prisma);
        const accessToken = texto(req.body.accessToken) ?? atual.accessToken;
        const webhookSecret = texto(req.body.webhookSecret) ?? atual.webhookSecret;
        const appUrlInput = texto(req.body.appUrl) ?? atual.appUrl;
        const webhookUrlInput = texto(req.body.webhookUrl) ?? atual.webhookUrl;
        if (!accessToken || !webhookSecret || !appUrlInput || !webhookUrlInput) {
            return res.status(400).json({ message: 'Preencha o access token, o segredo do webhook, a URL do sistema e a URL do webhook.' });
        }
        if (!accessToken.startsWith('TEST-') && !accessToken.startsWith('APP_USR-')) {
            return res.status(400).json({ message: 'O access token deve começar com TEST- (sandbox) ou APP_USR- (produção).' });
        }
        let appUrl;
        let webhookUrl;
        try {
            appUrl = (0, mercadoPago_1.validarUrlPublicaHttps)(appUrlInput, 'URL do sistema');
            webhookUrl = (0, mercadoPago_1.validarUrlPublicaHttps)(webhookUrlInput, 'URL do webhook');
        }
        catch (error) {
            if (error instanceof mercadoPago_1.MercadoPagoConfigurationError)
                return res.status(400).json({ message: error.message });
            throw error;
        }
        const accessTokenCiphertext = (0, mercadoPago_1.criptografarCredencialMercadoPago)(accessToken);
        const webhookSecretCiphertext = (0, mercadoPago_1.criptografarCredencialMercadoPago)(webhookSecret);
        const saved = await prisma.configuracaoMercadoPago.upsert({
            where: { id: 'principal' },
            create: { id: 'principal', accessTokenCiphertext, webhookSecretCiphertext, appUrl, webhookUrl },
            update: { accessTokenCiphertext, webhookSecretCiphertext, appUrl, webhookUrl },
        });
        const settings = await (0, mercadoPago_1.lerConfiguracaoMercadoPago)(prisma);
        res.json({ ...resumoConfiguracao(settings), updatedAt: saved.updatedAt });
    }
    catch (error) {
        if (error instanceof mercadoPago_1.MercadoPagoConfigurationError) {
            return res.status(503).json({ message: error.message });
        }
        next(error);
    }
});
router.post('/test/connection', (0, auth_1.authorize)('admin'), async (_req, res, next) => {
    try {
        const config = await (0, mercadoPago_1.mercadoPagoConfigPersistida)(prisma);
        res.json(await (0, mercadoPago_1.validarContaMercadoPago)(config));
    }
    catch (error) {
        if (error instanceof mercadoPago_1.MercadoPagoConfigurationError) {
            return res.status(503).json({ message: error.message });
        }
        if (error instanceof mercadoPago_1.MercadoPagoRequestError) {
            return res.status(502).json({ message: error.message });
        }
        next(error);
    }
});
router.post('/test/pix', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const payerEmail = texto(req.body?.payerEmail);
        if (!payerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) {
            return res.status(400).json({ message: 'Informe o e-mail de um usuário de teste comprador do Mercado Pago.' });
        }
        const config = await (0, mercadoPago_1.mercadoPagoConfigPersistida)(prisma);
        res.status(201).json(await (0, mercadoPago_1.criarPixMercadoPagoTeste)(config, payerEmail));
    }
    catch (error) {
        if (error instanceof mercadoPago_1.MercadoPagoConfigurationError) {
            return res.status(error.message.includes('TEST do sandbox') ? 409 : 503).json({ message: error.message });
        }
        if (error instanceof mercadoPago_1.MercadoPagoRequestError) {
            return res.status(502).json({ message: error.message });
        }
        next(error);
    }
});
router.post('/webhook', async (req, res, next) => {
    const topic = texto(req.query.type) ?? texto(req.query.topic) ?? texto(req.body?.type) ?? texto(req.body?.topic);
    if (topic !== 'payment')
        return res.sendStatus(200);
    const paymentId = idNumerico(req.query['data.id']) ?? idNumerico(req.body?.data?.id) ?? idNumerico(req.body?.id);
    if (!paymentId || !/^\d+$/.test(paymentId))
        return res.sendStatus(200);
    let config;
    try {
        config = await (0, mercadoPago_1.mercadoPagoConfigPersistida)(prisma);
    }
    catch (error) {
        if (error instanceof mercadoPago_1.MercadoPagoConfigurationError) {
            console.error('Webhook do Mercado Pago não configurado:', error.message);
            return res.status(503).json({ message: 'Webhook de pagamentos não está configurado.' });
        }
        return next(error);
    }
    if (!(0, mercadoPago_1.validarAssinaturaWebhook)(req.get('x-signature'), req.get('x-request-id'), paymentId, config.webhookSecret)) {
        return res.status(401).json({ message: 'Assinatura do webhook inválida.' });
    }
    let pagamentoMercadoPago;
    try {
        pagamentoMercadoPago = await (0, mercadoPago_1.obterPagamentoMercadoPago)(config, paymentId);
    }
    catch (error) {
        if (error instanceof mercadoPago_1.MercadoPagoRequestError) {
            console.error('Falha ao consultar pagamento no Mercado Pago:', error.message);
            return res.status(502).json({ message: error.message });
        }
        return next(error);
    }
    try {
        if (String(pagamentoMercadoPago.id) !== paymentId) {
            console.error(`Identificador incompatível na consulta do pagamento ${paymentId}.`);
            return res.sendStatus(200);
        }
        const referencia = texto(pagamentoMercadoPago.external_reference);
        if (!referencia)
            return res.sendStatus(200);
        const pagamento = await prisma.pagamento.findUnique({
            where: { id: referencia },
            include: {
                inscricao: true,
                categoriasEquipe: { include: { equipeCategoria: true } },
            },
        });
        if (!pagamento)
            return res.sendStatus(200);
        const valorRecebido = Number(pagamentoMercadoPago.transaction_amount);
        const valorEsperado = Number(pagamento.valor);
        const valorAlocado = pagamento.categoriasEquipe.reduce((total, item) => total + Math.round(Number(item.valor) * 100), 0);
        if (pagamentoMercadoPago.currency_id !== 'BRL' ||
            !Number.isFinite(valorRecebido) ||
            Math.round(valorRecebido * 100) !== Math.round(valorEsperado * 100) ||
            (!pagamento.inscricaoId && (pagamento.categoriasEquipe.length === 0 || valorAlocado !== Math.round(valorEsperado * 100)))) {
            console.error(`Valor ou moeda incompatível para o pagamento ${pagamento.id}.`);
            return res.sendStatus(200);
        }
        const status = {
            approved: client_1.PagamentoStatus.PAGO,
            pending: client_1.PagamentoStatus.PENDENTE,
            in_process: client_1.PagamentoStatus.EM_PROCESSAMENTO,
            rejected: client_1.PagamentoStatus.CANCELADO,
            cancelled: client_1.PagamentoStatus.CANCELADO,
            expired: client_1.PagamentoStatus.CANCELADO,
            refunded: client_1.PagamentoStatus.CANCELADO,
            charged_back: client_1.PagamentoStatus.CANCELADO,
        }[pagamentoMercadoPago.status ?? ''];
        if (!status)
            return res.sendStatus(200);
        const metodo = pagamentoMercadoPago.payment_method_id === 'pix'
            ? client_1.PagamentoMetodo.PIX
            : pagamentoMercadoPago.payment_type_id === 'credit_card' || pagamentoMercadoPago.payment_type_id === 'debit_card'
                ? client_1.PagamentoMetodo.CARTAO
                : pagamento.metodo;
        const aprovadoEm = pagamentoMercadoPago.date_approved ? new Date(pagamentoMercadoPago.date_approved) : new Date();
        await prisma.$transaction(async (tx) => {
            await tx.pagamento.update({
                where: { id: pagamento.id },
                data: {
                    gatewayPaymentId: String(pagamentoMercadoPago.id),
                    metodo,
                    status,
                    ...(status === client_1.PagamentoStatus.PAGO
                        ? { dataPagamento: Number.isNaN(aprovadoEm.getTime()) ? new Date() : aprovadoEm }
                        : {}),
                },
            });
            if (status === client_1.PagamentoStatus.PAGO && pagamento.inscricaoId) {
                await tx.inscricao.update({
                    where: { id: pagamento.inscricaoId },
                    data: { status: 'CONFIRMED' },
                });
            }
            if (pagamento.categoriasEquipe.length) {
                const statusCategoria = status === client_1.PagamentoStatus.PAGO
                    ? 'PAGO'
                    : ['refunded', 'charged_back'].includes(pagamentoMercadoPago.status ?? '')
                        ? 'PENDENTE'
                        : null;
                if (statusCategoria) {
                    await tx.equipeCategoria.updateMany({
                        where: { id: { in: pagamento.categoriasEquipe.map((item) => item.equipeCategoriaId) } },
                        data: { statusPagamento: statusCategoria },
                    });
                }
            }
        });
        res.sendStatus(200);
    }
    catch (error) {
        next(error);
    }
});
exports.default = router;
