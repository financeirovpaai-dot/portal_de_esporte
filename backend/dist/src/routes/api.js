"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const sumulas_1 = __importDefault(require("./sumulas"));
const inscricoes_1 = __importDefault(require("./inscricoes"));
const admin_1 = __importDefault(require("./admin"));
const ranking_1 = __importDefault(require("./ranking"));
const mercadoPago_1 = __importDefault(require("./mercadoPago"));
const image_1 = require("../services/image");
const homeConfiguration_1 = require("../services/homeConfiguration");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
// Leitura de competições é pública; todo o resto exige login.
router.use((req, res, next) => {
    if (req.method === 'POST' && req.path === '/mercadopago/webhook')
        return next();
    if (req.method === 'GET' && (req.path.startsWith('/competicoes') || req.path.startsWith('/ranking') ||
        req.path.startsWith('/modalidades') || req.path === '/pagina-inicial'))
        return next();
    return (0, auth_1.authenticate)(req, res, () => {
        if (req.user?.mustChangePassword) {
            return res.status(403).json({ message: 'Troque sua senha para continuar.', code: 'PASSWORD_CHANGE_REQUIRED' });
        }
        next();
    });
});
router.post('/competicoes', (0, auth_1.authorize)('admin'));
router.put('/competicoes/:id', (0, auth_1.authorize)('admin'));
router.use('/relatorios', (0, auth_1.authorize)('admin'));
router.use('/escalas', (0, auth_1.authorize)('referee', 'admin'));
router.use('/dashboard', (0, auth_1.authorize)('admin'));
router.use(['/jogos', '/arbitros'], (0, auth_1.authorize)('admin'));
router.use(['/equipes', '/atletas'], (0, auth_1.authorize)('admin', 'team'));
router.get('/modalidades', async (_req, res, next) => {
    try {
        res.json(await prisma.modalidadeEsportiva.findMany({ orderBy: { nome: 'asc' } }));
    }
    catch (e) {
        next(e);
    }
});
router.post('/modalidades', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const chave = typeof req.body.chave === 'string' ? req.body.chave.trim().toLowerCase() : '';
        const nome = typeof req.body.nome === 'string' ? req.body.nome.trim() : '';
        const icone = typeof req.body.icone === 'string' ? req.body.icone.trim() : '';
        if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(chave) || !nome || nome.length > 80 || icone.length > 24) {
            return res.status(400).json({ message: 'Informe uma chave válida, nome e ícone de até 24 caracteres.' });
        }
        const modalidade = await prisma.modalidadeEsportiva.create({ data: { chave, nome, icone: icone || '🏆' } });
        res.status(201).json(modalidade);
    }
    catch (e) {
        if (e?.code === 'P2002')
            return res.status(409).json({ message: 'Já existe uma modalidade com essa chave.' });
        next(e);
    }
});
router.put('/modalidades/:chave', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const nome = typeof req.body.nome === 'string' ? req.body.nome.trim() : '';
        const icone = typeof req.body.icone === 'string' ? req.body.icone.trim() : '';
        if (!nome || nome.length > 80 || icone.length > 24 ||
            (req.body.ativa !== undefined && typeof req.body.ativa !== 'boolean')) {
            return res.status(400).json({ message: 'Confira o nome, o ícone e a situação da modalidade.' });
        }
        const modalidade = await prisma.modalidadeEsportiva.update({
            where: { chave: req.params.chave },
            data: { nome, icone: icone || '🏆', ...(req.body.ativa !== undefined ? { ativa: req.body.ativa } : {}) },
        });
        res.json(modalidade);
    }
    catch (e) {
        if (e?.code === 'P2025')
            return res.status(404).json({ message: 'Modalidade não encontrada.' });
        next(e);
    }
});
router.delete('/modalidades/:chave', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const competicoes = await prisma.competicao.count({ where: { modalidade: req.params.chave } });
        if (competicoes)
            return res.status(409).json({ message: 'Não é possível excluir uma modalidade vinculada a competições. Desative-a para impedir novos usos.' });
        await prisma.modalidadeEsportiva.delete({ where: { chave: req.params.chave } });
        res.status(204).end();
    }
    catch (e) {
        if (e?.code === 'P2025')
            return res.status(404).json({ message: 'Modalidade não encontrada.' });
        next(e);
    }
});
router.use(admin_1.default);
router.use('/ranking', ranking_1.default);
// ---------- RESULTADOS ----------
router.get('/resultados', (0, auth_1.authorize)('admin'), async (_req, res, next) => {
    try {
        const resultados = await prisma.resultado.findMany({
            orderBy: { dataFim: 'desc' },
            include: { jogo: { include: { equipeA: true, equipeB: true, competicao: true, categoria: true } } },
        });
        res.json(resultados);
    }
    catch (e) {
        next(e);
    }
});
router.use('/sumulas', (0, auth_1.authorize)('referee', 'admin'), sumulas_1.default);
// ---------- DASHBOARD ----------
router.get('/dashboard', async (_req, res, next) => {
    try {
        const now = new Date();
        const [competicoesAtivas, proximosJogos, inscricoes, atletas, equipes, arbitros, eventosProximos, pagos, pendentes] = await Promise.all([
            prisma.competicao.count({ where: { status: 'ACTIVE' } }),
            prisma.jogo.count({ where: { dataHora: { gte: now }, status: 'SCHEDULED' } }),
            prisma.inscricao.count(),
            prisma.atleta.count(),
            prisma.equipe.count(),
            prisma.arbitro.count({ where: { available: true } }),
            prisma.competicao.count({ where: { dataInicio: { gte: now } } }),
            prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'PAGO' } }),
            prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'PENDENTE' } }),
        ]);
        res.json({
            competicoesAtivas, proximosJogos, inscricoes, atletas, equipes, arbitrosDisponiveis: arbitros, eventosProximos,
            pagamentosRecebidos: Number(pagos._sum.valor ?? 0),
            valoresPendentes: Number(pendentes._sum.valor ?? 0),
        });
    }
    catch (e) {
        next(e);
    }
});
// Escalas do árbitro logado
router.get('/escalas/minhas', async (req, res, next) => {
    try {
        const escalas = await prisma.escala.findMany({
            where: { arbitro: { userId: req.user.id } },
            include: { jogo: { include: { equipeA: true, equipeB: true, competicao: true, categoria: true } } },
            orderBy: { jogo: { dataHora: 'asc' } },
        });
        res.json(escalas);
    }
    catch (e) {
        next(e);
    }
});
const normalizeModalidade = (value) => {
    if (typeof value !== 'string')
        return null;
    const normalized = value.trim().toLowerCase();
    return /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(normalized) ? normalized : null;
};
const normalizeStatus = (value) => {
    if (typeof value !== 'string')
        return client_1.CompeticaoStatus.DRAFT;
    const normalized = value.trim().toUpperCase();
    return Object.values(client_1.CompeticaoStatus).includes(normalized)
        ? normalized
        : client_1.CompeticaoStatus.DRAFT;
};
const homeConfigurationJson = (config) => ({
    heroEyebrow: config.heroEyebrow,
    heroTitle: config.heroTitle,
    heroSubtitle: config.heroSubtitle,
    heroPrimaryLabel: config.heroPrimaryLabel,
    heroSecondaryLabel: config.heroSecondaryLabel,
    featuredBadge: config.featuredBadge,
    gamesTitle: config.gamesTitle,
    modalitiesTitle: config.modalitiesTitle,
    modalitiesSubtitle: config.modalitiesSubtitle,
    eventsTitle: config.eventsTitle,
    eventsButtonLabel: config.eventsButtonLabel,
    ctaTitle: config.ctaTitle,
    ctaSubtitle: config.ctaSubtitle,
    ctaPrimaryLabel: config.ctaPrimaryLabel,
    ctaSecondaryLabel: config.ctaSecondaryLabel,
    featuredCompetitionIds: config.featuredCompetitionIds,
    sections: config.sections.map((section) => ({ key: section.key, visible: section.visible })),
});
const normalizeCategorias = (categorias) => {
    if (!Array.isArray(categorias))
        return null;
    const normalizadas = [];
    const nomes = new Set();
    for (const categoria of categorias) {
        const nome = typeof categoria?.nome === 'string' ? categoria.nome.trim() : '';
        const nomeNormalizado = nome.toLocaleLowerCase('pt-BR');
        const valorInscricao = Number(categoria?.valorInscricao ?? 0);
        const idadeMin = categoria?.idadeMin == null || categoria.idadeMin === ''
            ? null
            : Number(categoria.idadeMin);
        const idadeMax = categoria?.idadeMax == null || categoria.idadeMax === ''
            ? null
            : Number(categoria.idadeMax);
        const id = typeof categoria?.id === 'string' && categoria.id.trim() ? categoria.id.trim() : undefined;
        if (!nome || !Number.isFinite(valorInscricao) || valorInscricao < 0 ||
            (idadeMin !== null && (!Number.isInteger(idadeMin) || idadeMin < 0 || idadeMin > 120)) ||
            (idadeMax !== null && (!Number.isInteger(idadeMax) || idadeMax < 0 || idadeMax > 120)) ||
            (idadeMin !== null && idadeMax !== null && idadeMin > idadeMax) ||
            nomes.has(nomeNormalizado) ||
            (categoria?.id != null && typeof categoria.id !== 'string')) {
            return null;
        }
        nomes.add(nomeNormalizado);
        normalizadas.push({ id, nome, valorInscricao, idadeMin, idadeMax });
    }
    return normalizadas;
};
// ---------- COMPETIÇÕES ----------
router.get('/competicoes', async (req, res, next) => {
    try {
        const { modalidade, status } = req.query;
        const where = {};
        const modalidadeNormalizada = normalizeModalidade(modalidade);
        const statusNormalizado = typeof status === 'string' ? normalizeStatus(status) : null;
        if (modalidade !== undefined && !modalidadeNormalizada) {
            return res.status(400).json({ message: 'Modalidade inválida' });
        }
        if (modalidadeNormalizada)
            where.modalidade = modalidadeNormalizada;
        if (statusNormalizado)
            where.status = statusNormalizado;
        const competicoes = await prisma.competicao.findMany({ where, include: { categorias: true }, orderBy: { nome: 'asc' } });
        res.json(competicoes);
    }
    catch (e) {
        next(e);
    }
});
router.post('/competicoes', async (req, res, next) => {
    try {
        const { nome, descricao, cidade, modalidade, dataInicio, dataFim, status, categorias, foto } = req.body;
        if (!nome?.trim())
            return res.status(400).json({ message: 'Nome é obrigatório' });
        const modalidadeNormalizada = normalizeModalidade(modalidade);
        if (!modalidadeNormalizada || !(await prisma.modalidadeEsportiva.findFirst({ where: { chave: modalidadeNormalizada, ativa: true } }))) {
            return res.status(400).json({ message: 'Modalidade inválida ou inativa' });
        }
        const imagem = (0, image_1.normalizeImage)(foto);
        if (!imagem.valid)
            return res.status(400).json({ message: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' });
        const cats = normalizeCategorias(categorias);
        if (!cats || cats.length === 0) {
            return res.status(400).json({ message: 'Confira nome, taxa e limites de idade das categorias (idades entre 0 e 120).' });
        }
        const competicao = await prisma.competicao.create({
            data: {
                nome: nome.trim(),
                descricao: descricao || null,
                ...(imagem.value !== undefined ? { foto: imagem.value } : {}),
                cidade: cidade?.trim() || null,
                modalidade: modalidadeNormalizada,
                dataInicio: dataInicio ? new Date(dataInicio) : undefined,
                dataFim: dataFim ? new Date(dataFim) : undefined,
                status: normalizeStatus(status),
                categorias: {
                    create: cats.map((categoria) => ({
                        nome: categoria.nome,
                        valorInscricao: categoria.valorInscricao,
                        idadeMin: categoria.idadeMin,
                        idadeMax: categoria.idadeMax,
                    })),
                },
            },
            include: { categorias: true },
        });
        res.status(201).json(competicao);
    }
    catch (e) {
        next(e);
    }
});
router.get('/competicoes/:id', async (req, res, next) => {
    try {
        const competicao = await prisma.competicao.findUnique({
            where: { id: req.params.id },
            include: { categorias: true, jogos: true },
        });
        if (!competicao)
            return res.status(404).json({ message: 'Competição não encontrada' });
        res.json(competicao);
    }
    catch (e) {
        next(e);
    }
});
router.put('/competicoes/:id', async (req, res, next) => {
    try {
        const { nome, descricao, cidade, modalidade, status, dataInicio, dataFim, categorias, foto } = req.body;
        const modalidadeNormalizada = normalizeModalidade(modalidade);
        const competicaoExistente = modalidade === undefined
            ? null
            : await prisma.competicao.findUnique({ where: { id: req.params.id }, select: { modalidade: true } });
        const modalidadeAtiva = modalidade === undefined
            ? true
            : Boolean(modalidadeNormalizada && (competicaoExistente?.modalidade === modalidadeNormalizada || await prisma.modalidadeEsportiva.findFirst({
                where: { chave: modalidadeNormalizada, ativa: true },
                select: { chave: true },
            })));
        const cats = Array.isArray(categorias) ? normalizeCategorias(categorias) : null;
        const imagem = (0, image_1.normalizeImage)(foto);
        if (!imagem.valid) {
            return res.status(400).json({ message: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' });
        }
        if (categorias !== undefined && (!cats || cats.length === 0)) {
            return res.status(400).json({ message: 'Confira nome, taxa e limites de idade das categorias (idades entre 0 e 120).' });
        }
        const competicaoAtualizada = await prisma.$transaction(async (tx) => {
            const data = {
                ...(nome !== undefined && nome !== null ? { nome: nome.trim() } : {}),
                ...(descricao !== undefined ? { descricao: descricao?.trim() || null } : {}),
                ...(imagem.value !== undefined ? { foto: imagem.value } : {}),
                ...(cidade !== undefined ? { cidade: cidade?.trim() || null } : {}),
                ...(modalidadeNormalizada ? { modalidade: modalidadeNormalizada } : {}),
                ...(status !== undefined ? { status: normalizeStatus(status) } : {}),
                ...(dataInicio !== undefined ? { dataInicio: dataInicio ? new Date(dataInicio) : null } : {}),
                ...(dataFim !== undefined ? { dataFim: dataFim ? new Date(dataFim) : null } : {}),
            };
            if (nome !== undefined && !nome?.trim()) {
                throw new Error('Nome é obrigatório');
            }
            if (modalidade !== undefined && (!modalidadeNormalizada || !modalidadeAtiva)) {
                throw new Error('Modalidade inválida ou inativa');
            }
            const competicao = await tx.competicao.update({
                where: { id: req.params.id },
                data,
            });
            if (categorias !== undefined && cats) {
                const existentes = await tx.categoria.findMany({
                    where: { competicaoId: req.params.id },
                    select: { id: true },
                });
                const idsExistentes = new Set(existentes.map((categoria) => categoria.id));
                const idsEnviados = cats.flatMap((categoria) => categoria.id ? [categoria.id] : []);
                if (new Set(idsEnviados).size !== idsEnviados.length ||
                    idsEnviados.some((id) => !idsExistentes.has(id))) {
                    throw new Error('Uma ou mais categorias não pertencem a esta competição.');
                }
                if (existentes.length && cats.every((categoria) => !categoria.id)) {
                    throw new Error('Atualize a tela antes de editar as categorias para preservar as equipes e os atletas vinculados.');
                }
                for (const categoria of cats) {
                    const data = {
                        nome: categoria.nome,
                        valorInscricao: categoria.valorInscricao,
                        idadeMin: categoria.idadeMin,
                        idadeMax: categoria.idadeMax,
                    };
                    if (categoria.id) {
                        await tx.categoria.update({ where: { id: categoria.id }, data });
                    }
                    else {
                        await tx.categoria.create({
                            data: { ...data, competicaoId: req.params.id },
                        });
                    }
                }
                const removidos = [...idsExistentes].filter((id) => !idsEnviados.includes(id));
                if (removidos.length) {
                    const [equipes, jogos, inscricoes, classificacoes] = await Promise.all([
                        tx.equipeCategoria.count({ where: { categoriaId: { in: removidos } } }),
                        tx.jogo.count({ where: { categoriaId: { in: removidos } } }),
                        tx.inscricao.count({ where: { categoriaId: { in: removidos } } }),
                        tx.classificacao.count({ where: { categoriaId: { in: removidos } } }),
                    ]);
                    if (equipes + jogos + inscricoes + classificacoes > 0) {
                        throw new Error('Não é possível remover categorias vinculadas a equipes, atletas ou jogos.');
                    }
                    await tx.categoria.deleteMany({ where: { id: { in: removidos } } });
                }
            }
            return tx.competicao.findUnique({
                where: { id: req.params.id },
                include: { categorias: true },
            });
        });
        if (!competicaoAtualizada)
            return res.status(404).json({ message: 'Competição não encontrada' });
        res.json(competicaoAtualizada);
    }
    catch (e) {
        if (e?.code === 'P2025')
            return res.status(404).json({ message: 'Competição não encontrada' });
        if (e instanceof Error && e.message.startsWith('Uma ou mais categorias')) {
            return res.status(400).json({ message: e.message });
        }
        if (e instanceof Error && e.message.startsWith('Atualize a tela')) {
            return res.status(409).json({ message: e.message });
        }
        if (e instanceof Error && e.message.startsWith('Não é possível remover categorias')) {
            return res.status(409).json({ message: e.message });
        }
        if (e instanceof Error && ['Nome é obrigatório', 'Modalidade inválida ou inativa'].includes(e.message)) {
            return res.status(400).json({ message: e.message });
        }
        next(e);
    }
});
router.get('/pagina-inicial', async (_req, res, next) => {
    try {
        const pagina = await prisma.configuracaoPaginaInicial.upsert({
            where: { id: 'principal' },
            create: {
                id: 'principal',
                conteudo: homeConfigurationJson(homeConfiguration_1.DEFAULT_HOME_CONFIGURATION),
            },
            update: {},
        });
        const configuracao = (0, homeConfiguration_1.normalizeHomeConfiguration)(pagina.conteudo);
        if (!configuracao)
            throw new Error('A configuração da página inicial armazenada é inválida.');
        res.json(configuracao);
    }
    catch (e) {
        next(e);
    }
});
router.put('/pagina-inicial', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const configuracao = (0, homeConfiguration_1.normalizeHomeConfiguration)(req.body);
        if (!configuracao) {
            return res.status(400).json({ message: 'Confira os textos, seções e competições em destaque da página inicial.' });
        }
        const competicoesEncontradas = await prisma.competicao.count({
            where: { id: { in: configuracao.featuredCompetitionIds } },
        });
        if (competicoesEncontradas !== configuracao.featuredCompetitionIds.length) {
            return res.status(400).json({ message: 'Uma ou mais competições em destaque não foram encontradas.' });
        }
        const conteudo = homeConfigurationJson(configuracao);
        const pagina = await prisma.configuracaoPaginaInicial.upsert({
            where: { id: 'principal' },
            create: { id: 'principal', conteudo },
            update: { conteudo },
        });
        const atualizado = (0, homeConfiguration_1.normalizeHomeConfiguration)(pagina.conteudo);
        if (!atualizado)
            throw new Error('Não foi possível validar a configuração salva da página inicial.');
        res.json(atualizado);
    }
    catch (e) {
        next(e);
    }
});
// ---------- INSCRIÇÕES E PAGAMENTOS ----------
router.use('/inscricoes', inscricoes_1.default);
router.use('/mercadopago', mercadoPago_1.default);
router.get('/pagamentos', (0, auth_1.authorize)('admin'), async (_req, res, next) => {
    try {
        res.json(await prisma.pagamento.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                inscricao: { include: { atleta: true, categoria: { include: { competicao: true } } } },
                categoriasEquipe: {
                    include: {
                        equipeCategoria: {
                            include: {
                                equipe: { select: { id: true, nome: true } },
                                categoria: { include: { competicao: true } },
                            },
                        },
                    },
                },
            },
        }));
    }
    catch (e) {
        next(e);
    }
});
// ---------- ARBITRAGEM (Escalas & Súmulas) ----------
router.get('/escalas/pending', (0, auth_1.authorize)('admin'), async (req, res, next) => {
    try {
        const escalas = await prisma.escala.findMany({
            where: { resposta: client_1.EscalaResposta.PENDENTE },
            include: { jogo: true, arbitro: true },
        });
        res.json(escalas);
    }
    catch (e) {
        next(e);
    }
});
// O árbitro só responde pela PRÓPRIA escala, e só enquanto estiver pendente.
async function responderEscala(req, res, next, resposta) {
    try {
        const escala = await prisma.escala.findUnique({ where: { id: req.params.id }, include: { arbitro: true, jogo: true } });
        if (!escala || escala.arbitro.userId !== req.user.id)
            return res.status(404).json({ message: 'Escala não encontrada' });
        if (escala.resposta !== client_1.EscalaResposta.PENDENTE)
            return res.status(409).json({ message: 'Esta escala já foi respondida' });
        if (escala.jogo.status === 'FINISHED')
            return res.status(409).json({ message: 'Jogo já finalizado' });
        const atualizada = await prisma.escala.update({
            where: { id: escala.id },
            data: { confirmado: resposta === 'ACEITO', resposta },
        });
        res.json({ ...atualizada, motivo: req.body?.motivo });
    }
    catch (e) {
        next(e);
    }
}
router.post('/escalas/:id/accept', (req, res, next) => responderEscala(req, res, next, 'ACEITO'));
router.post('/escalas/:id/reject', (req, res, next) => responderEscala(req, res, next, 'RECUSADO'));
// ---------- RELATÓRIOS ----------
router.get('/relatorios', async (req, res, next) => {
    try {
        const rels = await prisma.relatorio.findMany();
        res.json(rels);
    }
    catch (e) {
        next(e);
    }
});
router.post('/relatorios', async (req, res, next) => {
    try {
        const { tipo, parametros } = req.body;
        // aqui seria a geração real; por enquanto criamos um registro placeholder
        const rel = await prisma.relatorio.create({
            data: {
                tipo,
                parametros: parametros ?? undefined,
                caminhoArquivo: `/reports/${tipo}-${Date.now()}.pdf`,
            },
        });
        res.status(201).json(rel);
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
