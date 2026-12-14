"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = require("crypto");
const email_1 = require("../services/email");
const idadeCategoria_1 = require("../services/idadeCategoria");
const image_1 = require("../services/image");
const cpf_1 = require("../services/cpf");
const mercadoPago_1 = require("../services/mercadoPago");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const ok = (v) => typeof v === 'string' && v.trim().length > 0;
const equipeCategoriasInclude = {
    categoria: { include: { competicao: true } },
    atletas: { include: { atleta: { select: { id: true, name: true, numeroCamisa: true } } } },
    pagamentosEquipe: {
        include: {
            pagamento: { include: { categoriasEquipe: { select: { equipeCategoriaId: true } } } },
        },
    },
    comissaoEquipe: {
        select: {
            membroId: true,
            funcao: true,
            membro: { select: { id: true, nome: true } },
        },
    },
};
async function reenviarConvite(userId, name, role) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.mustChangePassword)
        return false;
    const invite = (0, email_1.createActivationInvite)();
    await prisma.user.update({
        where: { id: userId },
        data: { activationTokenHash: invite.tokenHash, activationExpiresAt: invite.expiresAt },
    });
    try {
        await (0, email_1.sendActivationEmail)({ to: user.email, name, role, token: invite.token });
        return true;
    }
    catch (error) {
        await prisma.user.update({
            where: { id: userId },
            data: { activationTokenHash: user.activationTokenHash, activationExpiresAt: user.activationExpiresAt },
        });
        console.error('Falha ao reenviar convite de ativação:', error);
        return false;
    }
}
const normalizeEscudo = image_1.normalizeImage;
const normalizeFoto = image_1.normalizeImage;
function normalizarMembroComissao(body) {
    const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
    if (!nome)
        return { ok: false, error: 'Nome do integrante é obrigatório' };
    if (body.cargo != null && typeof body.cargo !== 'string') {
        return { ok: false, error: 'Cargo do integrante inválido.' };
    }
    const cargo = typeof body.cargo === 'string' ? body.cargo.trim() : '';
    if (cargo.length > 80)
        return { ok: false, error: 'O cargo deve ter no máximo 80 caracteres.' };
    const textFields = ['endereco', 'numeroEndereco', 'telefone'];
    if (textFields.some((field) => body[field] != null && typeof body[field] !== 'string')) {
        return { ok: false, error: 'Confira endereço, número e telefone do integrante.' };
    }
    if (body.cpf != null && typeof body.cpf !== 'string')
        return { ok: false, error: 'CPF inválido.' };
    const cpf = typeof body.cpf === 'string' ? body.cpf.replace(/\D/g, '') : '';
    if (typeof body.cpf === 'string' && body.cpf.trim() && cpf.length !== 11) {
        return { ok: false, error: 'O CPF deve conter 11 números.' };
    }
    if (body.birthDate != null && body.birthDate !== '' && typeof body.birthDate !== 'string') {
        return { ok: false, error: 'Data de nascimento inválida.' };
    }
    const birthDate = typeof body.birthDate === 'string' && body.birthDate
        ? new Date(`${body.birthDate}T00:00:00.000Z`)
        : null;
    if (typeof body.birthDate === 'string' && body.birthDate &&
        (Number.isNaN(birthDate?.getTime()) || birthDate?.toISOString().slice(0, 10) !== body.birthDate)) {
        return { ok: false, error: 'Data de nascimento inválida.' };
    }
    const foto = normalizeFoto(body.foto);
    if (!foto.valid)
        return { ok: false, error: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' };
    return {
        ok: true,
        data: {
            nome,
            cargo: cargo || null,
            cpf: cpf || null,
            birthDate,
            endereco: typeof body.endereco === 'string' ? body.endereco.trim() || null : null,
            numeroEndereco: typeof body.numeroEndereco === 'string' ? body.numeroEndereco.trim() || null : null,
            telefone: typeof body.telefone === 'string' ? body.telefone.trim() || null : null,
            ...(foto.value !== undefined ? { foto: foto.value } : {}),
        },
    };
}
async function equipeAutorizada(req, equipeId) {
    if (req.user.role === 'admin') {
        return prisma.equipe.findUnique({ where: { id: equipeId }, select: { id: true } });
    }
    if (req.user.role === 'team') {
        return prisma.equipe.findFirst({ where: { id: equipeId, userId: req.user.id }, select: { id: true } });
    }
    return null;
}
router.get('/contas-equipe', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem consultar contas de equipe' });
        const contas = await prisma.user.findMany({
            where: { role: 'team' },
            select: {
                id: true, email: true, mustChangePassword: true, activationExpiresAt: true,
                equipe: { select: { id: true, nome: true } },
            },
            orderBy: { email: 'asc' },
        });
        res.json(contas);
    }
    catch (e) {
        next(e);
    }
});
router.post('/contas-equipe', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem criar contas de equipe' });
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            return res.status(400).json({ message: 'E-mail inválido' });
        if (await prisma.user.findUnique({ where: { email } }))
            return res.status(409).json({ message: 'Este e-mail já está cadastrado' });
        try {
            (0, email_1.assertEmailConfigured)();
        }
        catch (error) {
            return res.status(503).json({ message: error.message });
        }
        const invite = (0, email_1.createActivationInvite)();
        const conta = await prisma.user.create({
            data: {
                email,
                passwordHash: await bcryptjs_1.default.hash((0, crypto_1.randomBytes)(32).toString('hex'), 10),
                role: 'team',
                mustChangePassword: true,
                activationTokenHash: invite.tokenHash,
                activationExpiresAt: invite.expiresAt,
            },
            select: { id: true, email: true, role: true },
        });
        try {
            await (0, email_1.sendActivationEmail)({ to: email, name: email, role: 'equipe', token: invite.token });
        }
        catch (error) {
            console.error('Falha ao enviar convite de equipe:', error);
            await prisma.user.delete({ where: { id: conta.id } });
            return res.status(502).json({ message: 'Não foi possível enviar o convite. Verifique a configuração do serviço de e-mail e tente novamente.' });
        }
        res.status(201).json({ ...conta, message: 'Convite de ativação enviado por e-mail.' });
    }
    catch (e) {
        next(e);
    }
});
router.post('/contas-equipe/:id/convite', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem reenviar convites' });
        const conta = await prisma.user.findUnique({ where: { id: req.params.id } });
        if (!conta || conta.role !== 'team')
            return res.status(404).json({ message: 'Conta de equipe não encontrada' });
        if (!conta.mustChangePassword)
            return res.status(409).json({ message: 'Esta conta já foi ativada.' });
        try {
            (0, email_1.assertEmailConfigured)();
        }
        catch (error) {
            return res.status(503).json({ message: error.message });
        }
        const enviado = await reenviarConvite(conta.id, conta.email, 'equipe');
        if (!enviado)
            return res.status(502).json({ message: 'Não foi possível reenviar o convite. Tente novamente.' });
        res.json({ message: 'Convite reenviado.' });
    }
    catch (e) {
        next(e);
    }
});
// ---------- EQUIPES ----------
router.get('/equipes', async (req, res, next) => {
    try {
        const where = req.user.role === 'team' ? { userId: req.user.id } : {};
        res.json(await prisma.equipe.findMany({
            where,
            orderBy: { nome: 'asc' },
            include: {
                categoria: { include: { competicao: true } },
                categoriasEquipe: { include: equipeCategoriasInclude },
                _count: { select: { atletas: true } },
            },
        }));
    }
    catch (e) {
        next(e);
    }
});
router.post('/equipes', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const { nome, categoriaId, treinador, auxiliares, preparadorFisico } = req.body;
        if (!ok(nome))
            return res.status(400).json({ message: 'Nome da equipe é obrigatório' });
        if (req.user.role === 'team' && await prisma.equipe.findUnique({ where: { userId: req.user.id } })) {
            return res.status(409).json({ message: 'Esta conta já possui uma equipe cadastrada' });
        }
        const escudo = normalizeEscudo(req.body.escudo);
        if (!escudo.valid)
            return res.status(400).json({ message: 'Escudo inválido. Envie uma imagem PNG, JPEG ou WebP de até 1 MB.' });
        if (categoriaId && !(await prisma.categoria.findUnique({ where: { id: categoriaId } }))) {
            return res.status(404).json({ message: 'Categoria não encontrada' });
        }
        const equipe = await prisma.equipe.create({
            data: {
                nome: nome.trim(),
                ...(req.user.role === 'team' ? { userId: req.user.id } : {}),
                categoriaId: categoriaId || null,
                treinador: treinador?.trim() || null,
                escudo: escudo.value,
                auxiliares: auxiliares?.trim() || null,
                preparadorFisico: preparadorFisico?.trim() || null,
                ...(categoriaId ? {
                    categoriasEquipe: {
                        create: {
                            categoriaId,
                            treinador: treinador?.trim() || null,
                            auxiliares: auxiliares?.trim() || null,
                            preparadorFisico: preparadorFisico?.trim() || null,
                        },
                    },
                } : {}),
            },
        });
        res.status(201).json(equipe);
    }
    catch (e) {
        next(e);
    }
});
router.put('/equipes/:id', async (req, res, next) => {
    try {
        if (req.user.role === 'team' && !(await prisma.equipe.findFirst({ where: { id: req.params.id, userId: req.user.id } }))) {
            return res.status(404).json({ message: 'Equipe não encontrada' });
        }
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const { nome, categoriaId, treinador, auxiliares, preparadorFisico } = req.body;
        if (nome !== undefined && !ok(nome))
            return res.status(400).json({ message: 'Nome da equipe é obrigatório' });
        const escudo = normalizeEscudo(req.body.escudo);
        if (!escudo.valid)
            return res.status(400).json({ message: 'Escudo inválido. Envie uma imagem PNG, JPEG ou WebP de até 1 MB.' });
        if (categoriaId && !(await prisma.categoria.findUnique({ where: { id: categoriaId } }))) {
            return res.status(404).json({ message: 'Categoria não encontrada' });
        }
        const localizacao = {};
        for (const campo of ['campoEndereco', 'campoNumero', 'campoComplemento']) {
            if (req.body[campo] === undefined)
                continue;
            if (req.body[campo] !== null && typeof req.body[campo] !== 'string') {
                return res.status(400).json({ message: 'Confira o endereço do campo.' });
            }
            localizacao[campo] = typeof req.body[campo] === 'string' ? req.body[campo].trim() || null : null;
        }
        const latitudeInformada = Object.prototype.hasOwnProperty.call(req.body, 'campoLatitude');
        const longitudeInformada = Object.prototype.hasOwnProperty.call(req.body, 'campoLongitude');
        if (latitudeInformada !== longitudeInformada) {
            return res.status(400).json({ message: 'Informe latitude e longitude juntas.' });
        }
        if (latitudeInformada && longitudeInformada) {
            const coordenada = (valor) => valor === null || valor === ''
                ? null
                : typeof valor === 'number' || typeof valor === 'string' ? Number(valor) : Number.NaN;
            const latitude = coordenada(req.body.campoLatitude);
            const longitude = coordenada(req.body.campoLongitude);
            if ((latitude === null) !== (longitude === null) ||
                (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
                (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
                return res.status(400).json({ message: 'Marque uma localização válida no mapa.' });
            }
            localizacao.campoLatitude = latitude;
            localizacao.campoLongitude = longitude;
        }
        const equipe = await prisma.equipe.update({
            where: { id: req.params.id },
            data: {
                ...(nome !== undefined ? { nome: nome.trim() } : {}),
                ...(categoriaId !== undefined ? { categoriaId: categoriaId || null } : {}),
                ...(treinador !== undefined ? { treinador: treinador?.trim() || null } : {}),
                ...(escudo.value !== undefined ? { escudo: escudo.value } : {}),
                ...(auxiliares !== undefined ? { auxiliares: auxiliares?.trim() || null } : {}),
                ...(preparadorFisico !== undefined ? { preparadorFisico: preparadorFisico?.trim() || null } : {}),
                ...localizacao,
            },
            include: { categoria: { include: { competicao: true } }, _count: { select: { atletas: true } } },
        });
        res.json(equipe);
    }
    catch (e) {
        next(e);
    }
});
router.get('/equipes/:id/comissao', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const equipe = await equipeAutorizada(req, req.params.id);
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        res.json(await prisma.membroComissao.findMany({
            where: { equipeId: equipe.id },
            orderBy: { nome: 'asc' },
        }));
    }
    catch (e) {
        next(e);
    }
});
router.post('/equipes/:id/comissao', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const equipe = await equipeAutorizada(req, req.params.id);
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const membro = normalizarMembroComissao(req.body);
        if (!membro.ok)
            return res.status(400).json({ message: membro.error });
        const criado = await prisma.membroComissao.create({
            data: { ...membro.data, equipeId: equipe.id },
        });
        res.status(201).json(criado);
    }
    catch (e) {
        next(e);
    }
});
router.put('/equipes/:id/comissao/:membroId', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const equipe = await equipeAutorizada(req, req.params.id);
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const membroExistente = await prisma.membroComissao.findFirst({
            where: { id: req.params.membroId, equipeId: equipe.id },
            select: { id: true },
        });
        if (!membroExistente)
            return res.status(404).json({ message: 'Integrante da comissão não encontrado' });
        const membro = normalizarMembroComissao(req.body);
        if (!membro.ok)
            return res.status(400).json({ message: membro.error });
        const atualizado = await prisma.membroComissao.update({
            where: { id: membroExistente.id },
            data: membro.data,
        });
        res.json(atualizado);
    }
    catch (e) {
        next(e);
    }
});
router.delete('/equipes/:id/comissao/:membroId', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const equipe = await equipeAutorizada(req, req.params.id);
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const membro = await prisma.membroComissao.findFirst({
            where: { id: req.params.membroId, equipeId: equipe.id },
            select: { id: true },
        });
        if (!membro)
            return res.status(404).json({ message: 'Integrante da comissão não encontrado' });
        await prisma.membroComissao.delete({ where: { id: membro.id } });
        res.status(204).end();
    }
    catch (e) {
        next(e);
    }
});
router.put('/equipes/:id/categorias', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const equipe = req.user.role === 'team'
            ? await prisma.equipe.findFirst({ where: { id: req.params.id, userId: req.user.id }, select: { id: true } })
            : await prisma.equipe.findUnique({ where: { id: req.params.id }, select: { id: true } });
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const itens = req.body?.categorias;
        if (!Array.isArray(itens))
            return res.status(400).json({ message: 'Envie a lista de categorias da equipe' });
        const categorias = [];
        for (const item of itens) {
            const categoriaId = typeof item?.categoriaId === 'string' ? item.categoriaId.trim() : '';
            if (!categoriaId || !Array.isArray(item.atletaIds) ||
                item.atletaIds.some((id) => typeof id !== 'string' || !id.trim()) ||
                [item.treinador, item.auxiliares, item.preparadorFisico].some((value) => value != null && typeof value !== 'string') ||
                (item.comissao !== undefined && (!Array.isArray(item.comissao) || item.comissao.some((membro) => typeof membro?.membroId !== 'string' || !membro.membroId.trim() ||
                    (membro.funcao != null && typeof membro.funcao !== 'string'))))) {
                return res.status(400).json({ message: 'Confira os dados de cada categoria, comissão e elenco' });
            }
            const atletaIds = item.atletaIds.map((id) => id.trim());
            if (new Set(atletaIds).size !== atletaIds.length) {
                return res.status(400).json({ message: 'Há atletas duplicados em uma categoria' });
            }
            const comissao = item.comissao === undefined ? undefined : item.comissao.map((membro) => ({
                membroId: membro.membroId.trim(),
                funcao: typeof membro.funcao === 'string' ? membro.funcao.trim() || null : null,
            }));
            if (comissao && new Set(comissao.map((membro) => membro.membroId)).size !== comissao.length) {
                return res.status(400).json({ message: 'Há integrantes duplicados na comissão de uma categoria' });
            }
            categorias.push({
                categoriaId,
                treinador: typeof item.treinador === 'string' ? item.treinador.trim() || null : null,
                auxiliares: typeof item.auxiliares === 'string' ? item.auxiliares.trim() || null : null,
                preparadorFisico: typeof item.preparadorFisico === 'string' ? item.preparadorFisico.trim() || null : null,
                atletaIds,
                comissao,
            });
        }
        const categoriaIds = categorias.map((item) => item.categoriaId);
        if (new Set(categoriaIds).size !== categoriaIds.length) {
            return res.status(400).json({ message: 'A mesma categoria não pode ser selecionada mais de uma vez' });
        }
        const categoriasExistentes = await prisma.categoria.findMany({
            where: { id: { in: categoriaIds } },
            select: { id: true, valorInscricao: true },
        });
        if (categoriasExistentes.length !== categoriaIds.length) {
            return res.status(400).json({ message: 'Uma ou mais categorias não foram encontradas' });
        }
        const atletaIds = [...new Set(categorias.flatMap((item) => item.atletaIds))];
        if (atletaIds.length) {
            const atletasDaEquipe = await prisma.atleta.findMany({
                where: { id: { in: atletaIds }, equipeId: equipe.id },
                select: { id: true },
            });
            if (atletasDaEquipe.length !== atletaIds.length) {
                return res.status(400).json({ message: 'Todos os atletas selecionados devem pertencer a esta equipe' });
            }
        }
        const membroIds = [...new Set(categorias.flatMap((item) => item.comissao?.map((membro) => membro.membroId) ?? []))];
        if (membroIds.length) {
            const membrosDaEquipe = await prisma.membroComissao.findMany({
                where: { id: { in: membroIds }, equipeId: equipe.id },
                select: { id: true },
            });
            if (membrosDaEquipe.length !== membroIds.length) {
                return res.status(400).json({ message: 'Todos os integrantes da comissão devem pertencer a esta equipe' });
            }
        }
        const principal = categorias[0];
        const categoriasPorId = new Map(categoriasExistentes.map((categoria) => [categoria.id, categoria]));
        await prisma.$transaction(async (tx) => {
            const removidas = await tx.equipeCategoria.findMany({
                where: {
                    equipeId: equipe.id,
                    ...(categoriaIds.length ? { categoriaId: { notIn: categoriaIds } } : {}),
                },
                select: { pagamentosEquipe: { select: { pagamentoId: true } } },
            });
            if (removidas.some((item) => item.pagamentosEquipe.length > 0)) {
                throw new Error('Uma participação com pagamento iniciado ou concluído não pode ser removida.');
            }
            for (const item of categorias) {
                const categoria = categoriasPorId.get(item.categoriaId);
                const categoriaEquipe = await tx.equipeCategoria.upsert({
                    where: { equipeId_categoriaId: { equipeId: equipe.id, categoriaId: item.categoriaId } },
                    create: {
                        equipeId: equipe.id,
                        categoriaId: item.categoriaId,
                        valorInscricao: categoria?.valorInscricao ?? 0,
                        statusPagamento: Number(categoria?.valorInscricao ?? 0) > 0 ? 'PENDENTE' : 'ISENTO',
                        treinador: item.treinador,
                        auxiliares: item.auxiliares,
                        preparadorFisico: item.preparadorFisico,
                    },
                    update: {
                        treinador: item.treinador,
                        auxiliares: item.auxiliares,
                        preparadorFisico: item.preparadorFisico,
                    },
                });
                await tx.equipeCategoriaAtleta.deleteMany({ where: { equipeCategoriaId: categoriaEquipe.id } });
                if (item.atletaIds.length) {
                    await tx.equipeCategoriaAtleta.createMany({
                        data: item.atletaIds.map((atletaId) => ({ equipeCategoriaId: categoriaEquipe.id, atletaId })),
                    });
                }
                if (item.comissao !== undefined) {
                    await tx.equipeCategoriaComissao.deleteMany({ where: { equipeCategoriaId: categoriaEquipe.id } });
                    if (item.comissao.length) {
                        await tx.equipeCategoriaComissao.createMany({
                            data: item.comissao.map((membro) => ({
                                equipeCategoriaId: categoriaEquipe.id,
                                membroId: membro.membroId,
                                funcao: membro.funcao,
                            })),
                        });
                    }
                }
            }
            await tx.equipeCategoria.deleteMany({
                where: {
                    equipeId: equipe.id,
                    ...(categoriaIds.length ? { categoriaId: { notIn: categoriaIds } } : {}),
                },
            });
            await tx.equipe.update({
                where: { id: equipe.id },
                data: {
                    categoriaId: principal?.categoriaId ?? null,
                    treinador: principal?.treinador ?? null,
                    auxiliares: principal?.auxiliares ?? null,
                    preparadorFisico: principal?.preparadorFisico ?? null,
                },
            });
        });
        res.json(await prisma.equipeCategoria.findMany({
            where: { equipeId: equipe.id },
            include: equipeCategoriasInclude,
            orderBy: { categoria: { nome: 'asc' } },
        }));
    }
    catch (e) {
        if (e instanceof Error && e.message.startsWith('Uma participação com pagamento')) {
            return res.status(409).json({ message: e.message });
        }
        next(e);
    }
});
router.post('/equipes/:id/categorias/pagamento', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team') {
            return res.status(403).json({ message: 'Acesso negado' });
        }
        const equipe = req.user.role === 'team'
            ? await prisma.equipe.findFirst({
                where: { id: req.params.id, userId: req.user.id },
                include: { usuario: true },
            })
            : await prisma.equipe.findUnique({ where: { id: req.params.id }, include: { usuario: true } });
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const categoriaIds = req.body?.categoriaIds;
        if (!Array.isArray(categoriaIds) || categoriaIds.length === 0 ||
            categoriaIds.some((id) => typeof id !== 'string' || !id.trim())) {
            return res.status(400).json({ message: 'Selecione uma ou mais categorias para pagar.' });
        }
        const ids = categoriaIds.map((id) => id.trim());
        if (new Set(ids).size !== ids.length) {
            return res.status(400).json({ message: 'Há categorias duplicadas na solicitação de pagamento.' });
        }
        const participacoes = await prisma.equipeCategoria.findMany({
            where: { equipeId: equipe.id, id: { in: ids } },
            include: { categoria: { include: { competicao: true } } },
        });
        if (participacoes.length !== ids.length) {
            return res.status(400).json({ message: 'Uma ou mais categorias não pertencem a esta equipe.' });
        }
        if (new Set(participacoes.map((item) => item.categoria.competicaoId)).size !== 1) {
            return res.status(400).json({ message: 'Um checkout só pode reunir categorias da mesma competição.' });
        }
        if (participacoes.some((item) => item.statusPagamento !== 'PENDENTE' || Number(item.valorInscricao) <= 0)) {
            return res.status(409).json({ message: 'Selecione somente categorias com pagamento pendente.' });
        }
        const pagamentosAbertos = await prisma.pagamento.findMany({
            where: {
                metodo: 'MERCADO_PAGO',
                status: { in: ['PENDENTE', 'EM_PROCESSAMENTO'] },
                categoriasEquipe: { some: { equipeCategoriaId: { in: ids } } },
            },
            include: { categoriasEquipe: { select: { equipeCategoriaId: true } } },
        });
        if (pagamentosAbertos.length) {
            const idsSolicitados = [...ids].sort();
            const existente = pagamentosAbertos.find((pagamento) => pagamento.checkoutUrl &&
                JSON.stringify(pagamento.categoriasEquipe.map((item) => item.equipeCategoriaId).sort()) === JSON.stringify(idsSolicitados));
            if (existente?.checkoutUrl) {
                return res.json({ pagamento: existente, checkoutUrl: existente.checkoutUrl });
            }
            return res.status(409).json({
                message: 'Há um checkout pendente para uma destas categorias. Continue o pagamento existente antes de criar outro.',
            });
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
        if (!equipe.usuario?.email) {
            return res.status(400).json({ message: 'A conta da equipe precisa ter um e-mail para iniciar o pagamento.' });
        }
        const valorCentavos = participacoes.reduce((total, item) => total + Math.round(Number(item.valorInscricao) * 100), 0);
        const valor = valorCentavos / 100;
        if (!Number.isFinite(valor) || valor <= 0) {
            return res.status(400).json({ message: 'As categorias selecionadas não possuem taxa de inscrição válida.' });
        }
        const pagamento = await prisma.$transaction(async (tx) => {
            const novoPagamento = await tx.pagamento.create({
                data: { metodo: 'MERCADO_PAGO', valor, status: 'PENDENTE' },
            });
            await tx.pagamentoEquipeCategoria.createMany({
                data: participacoes.map((item) => ({
                    pagamentoId: novoPagamento.id,
                    equipeCategoriaId: item.id,
                    valor: item.valorInscricao,
                })),
            });
            return novoPagamento;
        });
        const competicao = participacoes[0].categoria.competicao.nome;
        const nomesCategorias = participacoes.map((item) => item.categoria.nome).join(', ');
        let checkout;
        try {
            checkout = await (0, mercadoPago_1.criarPreferenciaMercadoPago)(config, {
                pagamentoId: pagamento.id,
                returnTo: { path: '/equipe/categorias', queryKey: 'equipeId', id: equipe.id },
                titulo: `Equipe ${equipe.nome} · ${competicao} · ${nomesCategorias}`.slice(0, 250),
                valor,
                nome: equipe.nome,
                email: equipe.usuario.email,
            });
        }
        catch (error) {
            await prisma.pagamento.update({ where: { id: pagamento.id }, data: { status: 'CANCELADO' } });
            if (error instanceof mercadoPago_1.MercadoPagoRequestError) {
                console.error('Falha ao criar checkout de equipe no Mercado Pago:', error.message);
                return res.status(502).json({ message: error.message });
            }
            throw error;
        }
        const atualizado = await prisma.pagamento.update({
            where: { id: pagamento.id },
            data: { gatewayPreferenceId: checkout.id, checkoutUrl: checkout.checkoutUrl },
            include: { categoriasEquipe: true },
        });
        res.status(201).json({ pagamento: atualizado, checkoutUrl: checkout.checkoutUrl });
    }
    catch (e) {
        next(e);
    }
});
router.delete('/equipes/:id', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem excluir equipes' });
        const equipe = await prisma.equipe.findUnique({ where: { id: req.params.id } });
        if (!equipe)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const [atletas, inscricoes, jogosComoA, jogosComoB, pagamentos] = await Promise.all([
            prisma.atleta.count({ where: { equipeId: equipe.id } }),
            prisma.inscricao.count({ where: { equipeId: equipe.id } }),
            prisma.jogo.count({ where: { equipeAId: equipe.id } }),
            prisma.jogo.count({ where: { equipeBId: equipe.id } }),
            prisma.pagamentoEquipeCategoria.count({ where: { equipeCategoria: { equipeId: equipe.id } } }),
        ]);
        if (atletas + inscricoes + jogosComoA + jogosComoB + pagamentos > 0) {
            return res.status(409).json({ message: 'Não é possível excluir uma equipe vinculada a atletas, inscrições, jogos ou pagamentos.' });
        }
        await prisma.equipe.delete({ where: { id: equipe.id } });
        res.status(204).end();
    }
    catch (e) {
        next(e);
    }
});
// ---------- ATLETAS ----------
router.get('/atletas', async (req, res, next) => {
    try {
        const equipe = req.user.role === 'team'
            ? await prisma.equipe.findUnique({ where: { userId: req.user.id }, select: { id: true } })
            : undefined;
        if (req.user.role === 'team' && !equipe)
            return res.json([]);
        res.json(await prisma.atleta.findMany({
            where: req.user.role === 'team' ? { equipeId: equipe.id } : {},
            orderBy: { name: 'asc' },
            include: { equipe: true },
        }));
    }
    catch (e) {
        next(e);
    }
});
router.post('/atletas', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const { name, equipeId, numeroCamisa, birthDate, gender, cpf, naturalidade, nomeMae, nomePai, telefoneContato, } = req.body;
        const categoriaId = typeof req.body.categoriaId === 'string' ? req.body.categoriaId.trim() : '';
        if (!ok(name))
            return res.status(400).json({ message: 'Nome do atleta é obrigatório' });
        const foto = normalizeFoto(req.body.foto);
        if (!foto.valid)
            return res.status(400).json({ message: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' });
        const camposTexto = [naturalidade, nomeMae, nomePai, telefoneContato];
        if (camposTexto.some((value) => value != null && typeof value !== 'string')) {
            return res.status(400).json({ message: 'Confira naturalidade, nomes dos responsáveis e telefone.' });
        }
        if (cpf != null && typeof cpf !== 'string')
            return res.status(400).json({ message: 'CPF inválido.' });
        const cpfNormalizado = typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
        if (typeof cpf === 'string' && cpf.trim() && !(0, cpf_1.validarCpf)(cpfNormalizado)) {
            return res.status(400).json({ message: 'Informe um CPF válido.' });
        }
        if (birthDate != null && birthDate !== '' && typeof birthDate !== 'string') {
            return res.status(400).json({ message: 'Data de nascimento inválida.' });
        }
        const dataNascimento = typeof birthDate === 'string' && birthDate
            ? new Date(`${birthDate}T00:00:00.000Z`)
            : null;
        if (typeof birthDate === 'string' && birthDate &&
            (Number.isNaN(dataNascimento?.getTime()) || dataNascimento?.toISOString().slice(0, 10) !== birthDate)) {
            return res.status(400).json({ message: 'Data de nascimento inválida.' });
        }
        const equipeDaConta = req.user.role === 'team'
            ? await prisma.equipe.findUnique({ where: { userId: req.user.id } })
            : null;
        if (req.user.role === 'team' && !equipeDaConta)
            return res.status(409).json({ message: 'Cadastre sua equipe antes de adicionar atletas' });
        const equipeAlvo = req.user.role === 'team' ? equipeDaConta.id : equipeId;
        if (equipeAlvo && !(await prisma.equipe.findUnique({ where: { id: equipeAlvo } }))) {
            return res.status(404).json({ message: 'Equipe não encontrada' });
        }
        if (req.user.role === 'team' && categoriaId && !await prisma.equipeCategoria.findUnique({
            where: { equipeId_categoriaId: { equipeId: equipeAlvo, categoriaId } },
            select: { id: true },
        })) {
            return res.status(400).json({ message: 'Selecione uma categoria participante antes de adicionar o atleta' });
        }
        const camisa = numeroCamisa === '' || numeroCamisa == null ? null : Number(numeroCamisa);
        if (camisa !== null && (!Number.isInteger(camisa) || camisa < 0 || camisa > 999)) {
            return res.status(400).json({ message: 'Número da camisa inválido' });
        }
        if (equipeAlvo && camisa !== null && (await prisma.atleta.findFirst({ where: { equipeId: equipeAlvo, numeroCamisa: camisa } }))) {
            return res.status(409).json({ message: `Já existe o atleta número ${camisa} nesta equipe` });
        }
        const resultadoCadastro = await prisma.$transaction(async (tx) => {
            const criado = await tx.atleta.create({
                data: {
                    name: name.trim(), equipeId: equipeAlvo || null, numeroCamisa: camisa,
                    birthDate: dataNascimento,
                    cpf: cpfNormalizado || null,
                    naturalidade: typeof naturalidade === 'string' ? naturalidade.trim() || null : null,
                    nomeMae: typeof nomeMae === 'string' ? nomeMae.trim() || null : null,
                    nomePai: typeof nomePai === 'string' ? nomePai.trim() || null : null,
                    telefoneContato: typeof telefoneContato === 'string' ? telefoneContato.trim() || null : null,
                    foto: foto.value ?? null,
                    gender: gender || null,
                },
            });
            let categoriasAssociadas = [];
            if (req.user.role === 'team' && equipeAlvo) {
                const participacoes = await tx.equipeCategoria.findMany({
                    where: { equipeId: equipeAlvo },
                    include: {
                        categoria: {
                            select: {
                                id: true,
                                nome: true,
                                idadeMin: true,
                                idadeMax: true,
                                competicao: { select: { nome: true, dataInicio: true } },
                            },
                        },
                    },
                });
                const compativeis = dataNascimento
                    ? participacoes.filter(({ categoria }) => {
                        return (0, idadeCategoria_1.atletaCompativelComCategoria)(dataNascimento, categoria.competicao.dataInicio, categoria.idadeMin, categoria.idadeMax);
                    })
                    : [];
                const participacoesAtleta = compativeis.length
                    ? compativeis
                    : categoriaId
                        ? participacoes.filter(({ categoria }) => categoria.id === categoriaId)
                        : [];
                if (participacoesAtleta.length) {
                    await tx.equipeCategoriaAtleta.createMany({
                        data: participacoesAtleta.map((participacao) => ({
                            equipeCategoriaId: participacao.id,
                            atletaId: criado.id,
                        })),
                        skipDuplicates: true,
                    });
                    categoriasAssociadas = participacoesAtleta.map(({ categoria }) => ({
                        id: categoria.id,
                        nome: categoria.nome,
                        competicao: categoria.competicao.nome,
                    }));
                }
            }
            return { atleta: criado, categoriasAssociadas };
        });
        res.status(201).json(resultadoCadastro);
    }
    catch (e) {
        next(e);
    }
});
router.put('/atletas/:id', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const atletaExistente = req.user.role === 'team'
            ? await prisma.atleta.findFirst({
                where: { id: req.params.id, equipe: { userId: req.user.id } },
                select: { id: true, equipeId: true },
            })
            : await prisma.atleta.findUnique({ where: { id: req.params.id }, select: { id: true, equipeId: true } });
        if (!atletaExistente)
            return res.status(404).json({ message: 'Atleta não encontrado' });
        const { name, birthDate, gender, cpf, naturalidade, nomeMae, nomePai, telefoneContato } = req.body;
        if (!ok(name))
            return res.status(400).json({ message: 'Nome do atleta é obrigatório' });
        const foto = normalizeFoto(req.body.foto);
        if (!foto.valid)
            return res.status(400).json({ message: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' });
        if ([naturalidade, nomeMae, nomePai, telefoneContato].some((value) => value != null && typeof value !== 'string')) {
            return res.status(400).json({ message: 'Confira naturalidade, nomes dos responsáveis e telefone.' });
        }
        if (cpf != null && typeof cpf !== 'string')
            return res.status(400).json({ message: 'CPF inválido.' });
        const cpfNormalizado = typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
        if (typeof cpf === 'string' && cpf.trim() && !(0, cpf_1.validarCpf)(cpfNormalizado)) {
            return res.status(400).json({ message: 'Informe um CPF válido.' });
        }
        if (birthDate != null && birthDate !== '' && typeof birthDate !== 'string') {
            return res.status(400).json({ message: 'Data de nascimento inválida.' });
        }
        const dataNascimento = typeof birthDate === 'string' && birthDate
            ? new Date(`${birthDate}T00:00:00.000Z`)
            : null;
        if (typeof birthDate === 'string' && birthDate &&
            (Number.isNaN(dataNascimento?.getTime()) || dataNascimento?.toISOString().slice(0, 10) !== birthDate)) {
            return res.status(400).json({ message: 'Data de nascimento inválida.' });
        }
        const camisa = req.body.numeroCamisa === '' || req.body.numeroCamisa == null ? null : Number(req.body.numeroCamisa);
        if (camisa !== null && (!Number.isInteger(camisa) || camisa < 0 || camisa > 999)) {
            return res.status(400).json({ message: 'Número da camisa inválido' });
        }
        if (atletaExistente.equipeId && camisa !== null &&
            await prisma.atleta.findFirst({
                where: { equipeId: atletaExistente.equipeId, numeroCamisa: camisa, id: { not: atletaExistente.id } },
                select: { id: true },
            })) {
            return res.status(409).json({ message: `Já existe outro atleta número ${camisa} nesta equipe` });
        }
        const atualizado = await prisma.atleta.update({
            where: { id: atletaExistente.id },
            data: {
                name: name.trim(),
                numeroCamisa: camisa,
                birthDate: dataNascimento,
                cpf: cpfNormalizado || null,
                naturalidade: typeof naturalidade === 'string' ? naturalidade.trim() || null : null,
                nomeMae: typeof nomeMae === 'string' ? nomeMae.trim() || null : null,
                nomePai: typeof nomePai === 'string' ? nomePai.trim() || null : null,
                telefoneContato: typeof telefoneContato === 'string' ? telefoneContato.trim() || null : null,
                gender: typeof gender === 'string' ? gender.trim() || null : null,
                ...(foto.value !== undefined ? { foto: foto.value } : {}),
            },
        });
        if (atletaExistente.equipeId && dataNascimento) {
            const participacoes = await prisma.equipeCategoria.findMany({
                where: { equipeId: atletaExistente.equipeId },
                include: {
                    categoria: {
                        select: {
                            idadeMin: true,
                            idadeMax: true,
                            competicao: { select: { dataInicio: true } },
                        },
                    },
                },
            });
            const elegiveis = participacoes.filter(({ categoria }) => (0, idadeCategoria_1.atletaCompativelComCategoria)(dataNascimento, categoria.competicao.dataInicio, categoria.idadeMin, categoria.idadeMax));
            if (elegiveis.length) {
                await prisma.equipeCategoriaAtleta.createMany({
                    data: elegiveis.map(({ id }) => ({ equipeCategoriaId: id, atletaId: atualizado.id })),
                    skipDuplicates: true,
                });
            }
        }
        res.json(atualizado);
    }
    catch (e) {
        next(e);
    }
});
router.delete('/atletas/:id', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'team')
            return res.status(403).json({ message: 'Acesso negado' });
        const atleta = req.user.role === 'team'
            ? await prisma.atleta.findFirst({
                where: { id: req.params.id, equipe: { userId: req.user.id } },
                select: { id: true },
            })
            : await prisma.atleta.findUnique({ where: { id: req.params.id }, select: { id: true } });
        if (!atleta)
            return res.status(404).json({ message: 'Atleta não encontrado' });
        const [inscricoes, gols, cartoes, substituicoes, artilharias, classificacoes] = await Promise.all([
            prisma.inscricao.count({ where: { atletaId: atleta.id } }),
            prisma.gol.count({ where: { atletaId: atleta.id } }),
            prisma.cartao.count({ where: { atletaId: atleta.id } }),
            prisma.substituicao.count({ where: { OR: [{ atletaSaiuId: atleta.id }, { atletaEntraId: atleta.id }] } }),
            prisma.artilharia.count({ where: { atletaId: atleta.id } }),
            prisma.classificacao.count({ where: { atletaId: atleta.id } }),
        ]);
        if (inscricoes + gols + cartoes + substituicoes + artilharias + classificacoes > 0) {
            return res.status(409).json({ message: 'Não é possível excluir um atleta vinculado a inscrições, súmulas ou classificações.' });
        }
        await prisma.atleta.delete({ where: { id: atleta.id } });
        res.status(204).end();
    }
    catch (e) {
        next(e);
    }
});
router.get('/equipe/partidas', async (req, res, next) => {
    try {
        if (req.user.role !== 'team')
            return res.status(403).json({ message: 'Apenas contas de equipe podem consultar esta área' });
        const equipe = await prisma.equipe.findUnique({ where: { userId: req.user.id }, select: { id: true } });
        if (!equipe)
            return res.json([]);
        const jogos = await prisma.jogo.findMany({
            where: { OR: [{ equipeAId: equipe.id }, { equipeBId: equipe.id }] },
            orderBy: { dataHora: 'desc' },
            include: {
                competicao: { select: { id: true, nome: true } },
                categoria: { select: { nome: true } },
                equipeA: { select: { nome: true } },
                equipeB: { select: { nome: true } },
                resultado: true,
                sumula: {
                    select: {
                        gols: { include: { atleta: { select: { name: true } } }, orderBy: { minuto: 'asc' } },
                        cartoes: { include: { atleta: { select: { name: true } } }, orderBy: { minuto: 'asc' } },
                    },
                },
            },
        });
        res.json(jogos);
    }
    catch (e) {
        next(e);
    }
});
// ---------- JOGOS ----------
const jogoInclude = {
    competicao: true, categoria: true, equipeA: true, equipeB: true, resultado: true,
    escalas: { include: { arbitro: true } },
};
router.get('/jogos', async (_req, res, next) => {
    try {
        res.json(await prisma.jogo.findMany({ orderBy: { dataHora: 'desc' }, include: jogoInclude }));
    }
    catch (e) {
        next(e);
    }
});
router.post('/jogos', async (req, res, next) => {
    try {
        const { competicaoId, categoriaId, equipeAId, equipeBId, dataHora, local } = req.body;
        if (!competicaoId || !categoriaId || !equipeAId || !equipeBId || !dataHora) {
            return res.status(400).json({ message: 'Competição, categoria, equipes e data/hora são obrigatórios' });
        }
        if (equipeAId === equipeBId)
            return res.status(400).json({ message: 'As equipes devem ser diferentes' });
        const quando = new Date(dataHora);
        if (Number.isNaN(quando.getTime()))
            return res.status(400).json({ message: 'Data/hora inválida' });
        const categoria = await prisma.categoria.findUnique({ where: { id: categoriaId } });
        if (!categoria || categoria.competicaoId !== competicaoId) {
            return res.status(400).json({ message: 'A categoria não pertence à competição escolhida' });
        }
        const equipes = await prisma.equipe.count({ where: { id: { in: [equipeAId, equipeBId] } } });
        if (equipes !== 2)
            return res.status(404).json({ message: 'Equipe não encontrada' });
        const jogo = await prisma.jogo.create({
            data: { competicaoId, categoriaId, equipeAId, equipeBId, dataHora: quando, local: local?.trim() || null },
            include: jogoInclude,
        });
        res.status(201).json(jogo);
    }
    catch (e) {
        next(e);
    }
});
// ---------- ARBITRAGEM ----------
router.get('/arbitros', async (_req, res, next) => {
    try {
        const arbitros = await prisma.arbitro.findMany({
            orderBy: { name: 'asc' },
            include: { user: { select: { email: true, mustChangePassword: true, activationExpiresAt: true } } },
        });
        res.json(arbitros.map(({ user, ...arbitro }) => ({
            ...arbitro,
            email: user.email,
            mustChangePassword: user.mustChangePassword,
            activationExpiresAt: user.activationExpiresAt,
        })));
    }
    catch (e) {
        next(e);
    }
});
router.post('/arbitros', async (req, res, next) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const certificationLevel = typeof req.body.certificationLevel === 'string' ? req.body.certificationLevel.trim() : '';
        const contact = typeof req.body.contact === 'string' ? req.body.contact.trim() : '';
        if (!name || !email) {
            return res.status(400).json({ message: 'Nome e e-mail são obrigatórios' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'E-mail inválido' });
        }
        if (await prisma.user.findUnique({ where: { email } })) {
            return res.status(409).json({ message: 'Este e-mail já está cadastrado' });
        }
        try {
            (0, email_1.assertEmailConfigured)();
        }
        catch (error) {
            return res.status(503).json({ message: error.message });
        }
        const invite = (0, email_1.createActivationInvite)();
        const { arbitro, userId } = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    email,
                    passwordHash: await bcryptjs_1.default.hash((0, crypto_1.randomBytes)(32).toString('hex'), 10),
                    role: 'referee',
                    mustChangePassword: true,
                    activationTokenHash: invite.tokenHash,
                    activationExpiresAt: invite.expiresAt,
                },
            });
            const arbitro = await tx.arbitro.create({
                data: {
                    userId: user.id,
                    name,
                    certificationLevel: certificationLevel || null,
                    contact: contact || null,
                },
                include: { user: { select: { email: true, mustChangePassword: true, activationExpiresAt: true } } },
            });
            return { arbitro, userId: user.id };
        });
        try {
            await (0, email_1.sendActivationEmail)({ to: email, name, role: 'árbitro', token: invite.token });
        }
        catch (error) {
            console.error('Falha ao enviar convite de árbitro:', error);
            await prisma.$transaction(async (tx) => {
                await tx.arbitro.delete({ where: { userId } });
                await tx.user.delete({ where: { id: userId } });
            });
            return res.status(502).json({ message: 'Não foi possível enviar o convite. Verifique a configuração do serviço de e-mail e tente novamente.' });
        }
        res.status(201).json(arbitro);
    }
    catch (e) {
        next(e);
    }
});
router.post('/arbitros/:id/convite', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem reenviar convites' });
        const arbitro = await prisma.arbitro.findUnique({
            where: { id: req.params.id },
            include: { user: true },
        });
        if (!arbitro)
            return res.status(404).json({ message: 'Árbitro não encontrado' });
        if (!arbitro.user.mustChangePassword)
            return res.status(409).json({ message: 'Esta conta já foi ativada.' });
        try {
            (0, email_1.assertEmailConfigured)();
        }
        catch (error) {
            return res.status(503).json({ message: error.message });
        }
        const enviado = await reenviarConvite(arbitro.userId, arbitro.name, 'árbitro');
        if (!enviado)
            return res.status(502).json({ message: 'Não foi possível reenviar o convite. Tente novamente.' });
        res.json({ message: 'Convite reenviado.' });
    }
    catch (e) {
        next(e);
    }
});
// Escala um árbitro para o jogo (1 árbitro por jogo; reatribuir só se a escala não foi aceita)
router.post('/jogos/:id/escala', async (req, res, next) => {
    try {
        const { arbitroId } = req.body;
        const jogo = await prisma.jogo.findUnique({ where: { id: req.params.id }, include: { escalas: true } });
        if (!jogo)
            return res.status(404).json({ message: 'Jogo não encontrado' });
        if (jogo.status === 'FINISHED')
            return res.status(409).json({ message: 'Jogo já finalizado' });
        const arbitro = arbitroId ? await prisma.arbitro.findUnique({ where: { id: arbitroId } }) : null;
        if (!arbitro)
            return res.status(404).json({ message: 'Árbitro não encontrado' });
        if (!arbitro.available)
            return res.status(409).json({ message: 'Árbitro indisponível' });
        const aceita = jogo.escalas.find((e) => e.resposta === 'ACEITO');
        if (aceita)
            return res.status(409).json({ message: 'Este jogo já tem escala aceita por um árbitro' });
        // Conflito de agenda: mesmo árbitro em outro jogo no mesmo horário
        if (jogo.dataHora) {
            const conflito = await prisma.escala.findFirst({
                where: { arbitroId, resposta: { not: 'RECUSADO' }, jogoId: { not: jogo.id }, jogo: { dataHora: jogo.dataHora } },
            });
            if (conflito)
                return res.status(409).json({ message: 'O árbitro já está escalado em outro jogo no mesmo horário' });
        }
        const escala = await prisma.$transaction(async (tx) => {
            await tx.escala.deleteMany({ where: { jogoId: jogo.id, resposta: { in: ['PENDENTE', 'RECUSADO'] } } });
            return tx.escala.create({ data: { jogoId: jogo.id, arbitroId }, include: { arbitro: true } });
        });
        res.status(201).json(escala);
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
