"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const mercadoPago_1 = require("../services/mercadoPago");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const incluir = {
    categoria: { include: { competicao: true } },
    pagamentos: { orderBy: { createdAt: 'desc' } },
};
// Minhas inscrições (atleta)
router.get('/minhas', (0, auth_1.authorize)('athlete'), async (req, res, next) => {
    try {
        const atleta = await prisma.atleta.findUnique({ where: { userId: req.user.id } });
        if (!atleta)
            return res.json([]);
        res.json(await prisma.inscricao.findMany({ where: { atletaId: atleta.id }, include: incluir, orderBy: { createdAt: 'desc' } }));
    }
    catch (e) {
        next(e);
    }
});
// Listagem geral (admin)
router.get('/', (0, auth_1.authorize)('admin'), async (_req, res, next) => {
    try {
        res.json(await prisma.inscricao.findMany({
            include: { ...incluir, atleta: true },
            orderBy: { createdAt: 'desc' },
        }));
    }
    catch (e) {
        next(e);
    }
});
// Criar inscrição — o atleta é sempre o usuário logado (nunca vem do corpo)
router.post('/', (0, auth_1.authorize)('athlete'), async (req, res, next) => {
    try {
        const { categoriaId } = req.body;
        if (!categoriaId)
            return res.status(400).json({ message: 'Selecione uma categoria para continuar.' });
        const atleta = await prisma.atleta.findUnique({ where: { userId: req.user.id } });
        if (!atleta)
            return res.status(400).json({ message: 'Perfil de atleta não encontrado' });
        const categoria = await prisma.categoria.findUnique({ where: { id: categoriaId }, include: { competicao: true } });
        if (!categoria)
            return res.status(404).json({ message: 'Categoria não encontrada' });
        if (categoria.competicao.status !== 'ACTIVE')
            return res.status(400).json({ message: 'Inscrições encerradas para esta competição' });
        const existente = await prisma.inscricao.findFirst({
            where: { atletaId: atleta.id, categoriaId, status: { not: 'CANCELED' } },
            include: incluir,
        });
        if (existente)
            return res.status(409).json({ message: 'Você já está inscrito nesta categoria', inscricao: existente });
        const inscricao = await prisma.inscricao.create({ data: { atletaId: atleta.id, categoriaId }, include: incluir });
        res.status(201).json(inscricao);
    }
    catch (e) {
        next(e);
    }
});
// Criar ou reutilizar o checkout Mercado Pago de uma inscrição pendente
router.post('/:id/pagamento', (0, auth_1.authorize)('athlete'), async (req, res, next) => {
    try {
        const inscricao = await prisma.inscricao.findUnique({
            where: { id: req.params.id },
            include: { ...incluir, atleta: { include: { user: true } } },
        });
        if (!inscricao || inscricao.atleta.userId !== req.user.id)
            return res.status(404).json({ message: 'Inscrição não encontrada' });
        if (inscricao.status === 'CONFIRMED')
            return res.status(409).json({ message: 'Inscrição já confirmada' });
        if (inscricao.status === 'CANCELED')
            return res.status(400).json({ message: 'Inscrição cancelada' });
        const valor = Number(inscricao.categoria.valorInscricao);
        if (!(valor > 0))
            return res.status(400).json({ message: 'Categoria sem taxa de inscrição configurada' });
        const checkoutAtivo = inscricao.pagamentos.find((pagamento) => pagamento.metodo === 'MERCADO_PAGO' &&
            (pagamento.status === 'PENDENTE' || pagamento.status === 'EM_PROCESSAMENTO') &&
            pagamento.checkoutUrl);
        if (checkoutAtivo?.checkoutUrl) {
            return res.json({ pagamento: checkoutAtivo, checkoutUrl: checkoutAtivo.checkoutUrl });
        }
        let config;
        try {
            config = await (0, mercadoPago_1.mercadoPagoConfigPersistida)(prisma);
        }
        catch (error) {
            if (error instanceof mercadoPago_1.MercadoPagoConfigurationError) {
                return res.status(503).json({ message: error.message });
            }
            throw error;
        }
        if (!inscricao.atleta.user?.email) {
            return res.status(400).json({ message: 'O cadastro do atleta precisa ter um e-mail para iniciar o pagamento.' });
        }
        const pagamento = await prisma.pagamento.create({
            data: { inscricaoId: inscricao.id, metodo: 'MERCADO_PAGO', valor, status: 'PENDENTE' },
        });
        let checkout;
        try {
            checkout = await (0, mercadoPago_1.criarPreferenciaMercadoPago)(config, {
                pagamentoId: pagamento.id,
                inscricaoId: inscricao.id,
                titulo: `Inscrição ${inscricao.categoria.competicao.nome} · ${inscricao.categoria.nome}`,
                valor,
                nome: inscricao.atleta.name,
                email: inscricao.atleta.user.email,
            });
        }
        catch (error) {
            await prisma.pagamento.update({
                where: { id: pagamento.id },
                data: { status: 'CANCELADO' },
            });
            if (error instanceof mercadoPago_1.MercadoPagoRequestError) {
                console.error('Falha ao criar checkout do Mercado Pago:', error.message);
                return res.status(502).json({ message: error.message });
            }
            throw error;
        }
        const atualizado = await prisma.pagamento.update({
            where: { id: pagamento.id },
            data: {
                gatewayPreferenceId: checkout.id,
                checkoutUrl: checkout.checkoutUrl,
            },
        });
        await prisma.pagamento.updateMany({
            where: {
                inscricaoId: inscricao.id,
                id: { not: pagamento.id },
                status: { in: ['PENDENTE', 'EM_PROCESSAMENTO'] },
            },
            data: { status: 'CANCELADO' },
        });
        res.status(201).json({ pagamento: atualizado, checkoutUrl: checkout.checkoutUrl });
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
