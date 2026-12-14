"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const jogoInclude = {
    competicao: true,
    categoria: true,
    equipeA: true,
    equipeB: true,
};
const sumulaInclude = {
    gols: { include: { atleta: { select: { id: true, name: true, numeroCamisa: true } } }, orderBy: { minuto: 'asc' } },
    cartoes: { include: { atleta: { select: { id: true, name: true, numeroCamisa: true } } }, orderBy: { minuto: 'asc' } },
    substituicoes: {
        include: {
            atletaSaiu: { select: { id: true, name: true, numeroCamisa: true } },
            atletaEntra: { select: { id: true, name: true, numeroCamisa: true } },
        },
        orderBy: { minuto: 'asc' },
    },
    ocorrencias: { orderBy: { minuto: 'asc' } },
};
async function carregar(jogoId) {
    const [jogoBase, sumula, resultado] = await Promise.all([
        prisma.jogo.findUnique({ where: { id: jogoId }, include: jogoInclude }),
        prisma.sumula.findUnique({ where: { jogoId }, include: sumulaInclude }),
        prisma.resultado.findUnique({ where: { jogoId } }),
    ]);
    if (!jogoBase)
        return { jogo: null, sumula, resultado };
    const equipeIds = [jogoBase.equipeAId, jogoBase.equipeBId].filter((id) => Boolean(id));
    const [atletas, categoriasEquipe] = await Promise.all([
        prisma.atleta.findMany({
            where: { equipeId: { in: equipeIds } },
            select: { id: true, name: true, numeroCamisa: true, equipeId: true },
            orderBy: { numeroCamisa: 'asc' },
        }),
        prisma.equipeCategoria.findMany({
            where: { equipeId: { in: equipeIds } },
            include: {
                atletas: { include: { atleta: { select: { id: true, name: true, numeroCamisa: true, equipeId: true } } } },
                comissaoEquipe: { include: { membro: { select: { nome: true, cargo: true } } } },
            },
        }),
    ]);
    const atletasPorEquipe = new Map();
    const equipesComCategorias = new Set(categoriasEquipe.map(({ equipeId }) => equipeId));
    for (const equipeId of equipeIds) {
        const categoriaPrincipalId = equipeId === jogoBase.equipeA?.id
            ? jogoBase.equipeA.categoriaId
            : jogoBase.equipeB?.categoriaId;
        atletasPorEquipe.set(equipeId, equipesComCategorias.has(equipeId) || categoriaPrincipalId !== jogoBase.categoriaId
            ? []
            : atletas.filter((atleta) => atleta.equipeId === equipeId));
    }
    for (const categoriaEquipe of categoriasEquipe.filter(({ categoriaId }) => categoriaId === jogoBase.categoriaId)) {
        atletasPorEquipe.set(categoriaEquipe.equipeId, categoriaEquipe.atletas.map(({ atleta }) => atleta).sort((a, b) => (a.numeroCamisa ?? 0) - (b.numeroCamisa ?? 0)));
    }
    const equipeParaSumula = (equipe) => {
        if (!equipe)
            return null;
        const categoriaEquipe = categoriasEquipe.find((item) => item.equipeId === equipe.id && item.categoriaId === jogoBase.categoriaId);
        return {
            ...equipe,
            atletas: atletasPorEquipe.get(equipe.id) ?? [],
            treinador: categoriaEquipe ? categoriaEquipe.treinador : equipe.treinador,
            auxiliares: categoriaEquipe ? categoriaEquipe.auxiliares : equipe.auxiliares,
            preparadorFisico: categoriaEquipe ? categoriaEquipe.preparadorFisico : equipe.preparadorFisico,
            comissao: categoriaEquipe?.comissaoEquipe.map(({ membro, funcao }) => ({
                nome: membro.nome,
                cargo: funcao ?? membro.cargo,
            })) ?? [],
        };
    };
    const jogo = {
        ...jogoBase,
        equipeA: equipeParaSumula(jogoBase.equipeA),
        equipeB: equipeParaSumula(jogoBase.equipeB),
    };
    return { jogo, sumula, resultado };
}
// Árbitro: precisa ter escala ACEITA no jogo. Admin: somente leitura.
async function arbitroAutorizado(userId, jogoId) {
    const arbitro = await prisma.arbitro.findUnique({ where: { userId } });
    if (!arbitro)
        return null;
    const escala = await prisma.escala.findFirst({ where: { jogoId, arbitroId: arbitro.id, resposta: 'ACEITO' } });
    return escala ? arbitro : null;
}
const minutoValido = (value) => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 120;
async function finalizarSumula(jogoId, arbitroId, body) {
    const { jogo } = await carregar(jogoId);
    if (!jogo || !jogo.equipeA || !jogo.equipeB) {
        return { ok: false, error: { status: 404, message: 'Jogo não encontrado ou sem duas equipes' } };
    }
    if (await prisma.sumula.findUnique({ where: { jogoId } })) {
        return { ok: false, error: { status: 409, message: 'Súmula já cadastrada para este jogo' } };
    }
    const gols = body.gols ?? [];
    const cartoes = body.cartoes ?? [];
    const substituicoes = body.substituicoes ?? [];
    const ocorrencias = body.ocorrencias ?? [];
    if (![gols, cartoes, substituicoes, ocorrencias].every(Array.isArray)) {
        return { ok: false, error: { status: 400, message: 'Os eventos da súmula devem ser enviados em listas válidas' } };
    }
    const tiposGol = ['NORMAL', 'PENALTY', 'OWN'];
    const tiposCartao = ['AMARELO', 'VERMELHO'];
    const eventoMinutos = [
        ...gols.map((evento) => evento.minuto),
        ...cartoes.map((evento) => evento.minuto),
        ...substituicoes.map((evento) => evento.minuto),
        ...ocorrencias.map((evento) => evento.minuto),
    ];
    if (eventoMinutos.some((minuto) => minuto != null && !minutoValido(minuto))) {
        return { ok: false, error: { status: 400, message: 'Minuto inválido (0 a 120)' } };
    }
    if ([...gols, ...cartoes, ...substituicoes].some((evento) => !minutoValido(evento.minuto))) {
        return { ok: false, error: { status: 400, message: 'Gol, cartão e substituição precisam de um minuto válido (0 a 120)' } };
    }
    if (gols.some((gol) => !gol.atletaId || !tiposGol.includes(gol.tipo ?? 'NORMAL'))) {
        return { ok: false, error: { status: 400, message: 'Confira o atleta e o tipo de cada gol' } };
    }
    if (cartoes.some((cartao) => !cartao.atletaId || !tiposCartao.includes(cartao.tipo))) {
        return { ok: false, error: { status: 400, message: 'Confira o atleta e o tipo de cada cartão' } };
    }
    if (substituicoes.some((substituicao) => !substituicao.atletaSaiuId || !substituicao.atletaEntraId || substituicao.atletaSaiuId === substituicao.atletaEntraId)) {
        return { ok: false, error: { status: 400, message: 'Confira os atletas de cada substituição' } };
    }
    if (ocorrencias.some((ocorrencia) => typeof ocorrencia.descricao !== 'string' || !ocorrencia.descricao.trim())) {
        return { ok: false, error: { status: 400, message: 'Toda ocorrência precisa de uma descrição' } };
    }
    if (arbitroId && !(await prisma.arbitro.findUnique({ where: { id: arbitroId } }))) {
        return { ok: false, error: { status: 404, message: 'Árbitro não encontrado' } };
    }
    const timeDe = new Map();
    [...jogo.equipeA.atletas.map((atleta) => [atleta.id, jogo.equipeA.id]), ...jogo.equipeB.atletas.map((atleta) => [atleta.id, jogo.equipeB.id])]
        .forEach(([atletaId, equipeId]) => timeDe.set(atletaId, equipeId));
    const atletaIds = [
        ...gols.map((gol) => gol.atletaId),
        ...cartoes.map((cartao) => cartao.atletaId),
        ...substituicoes.flatMap((substituicao) => [substituicao.atletaSaiuId, substituicao.atletaEntraId]),
    ];
    if (atletaIds.some((id) => !timeDe.has(id))) {
        return { ok: false, error: { status: 400, message: 'Os atletas informados devem pertencer às equipes deste jogo' } };
    }
    let placarA = 0;
    let placarB = 0;
    for (const gol of gols) {
        const time = timeDe.get(gol.atletaId);
        const paraA = (time === jogo.equipeA.id) !== (gol.tipo === 'OWN');
        paraA ? placarA++ : placarB++;
    }
    const agora = new Date();
    const sumula = await prisma.$transaction(async (tx) => {
        const criada = await tx.sumula.create({
            data: {
                jogoId,
                arbitroId,
                encerradoEm: agora,
                observacoes: typeof body.observacoes === 'string' ? body.observacoes.trim() || null : null,
                gols: { create: gols.map((gol) => ({ atletaId: gol.atletaId, minuto: gol.minuto, tipo: gol.tipo ?? 'NORMAL' })) },
                cartoes: { create: cartoes.map((cartao) => ({ atletaId: cartao.atletaId, tipo: cartao.tipo, minuto: cartao.minuto })) },
                substituicoes: { create: substituicoes.map((substituicao) => ({
                        atletaSaiuId: substituicao.atletaSaiuId,
                        atletaEntraId: substituicao.atletaEntraId,
                        minuto: substituicao.minuto,
                    })) },
                ocorrencias: { create: ocorrencias.map((ocorrencia) => ({
                        descricao: ocorrencia.descricao.trim(),
                        minuto: ocorrencia.minuto ?? null,
                    })) },
            },
            include: sumulaInclude,
        });
        await tx.resultado.upsert({
            where: { jogoId },
            update: { placarA, placarB, dataFim: agora },
            create: { jogoId, placarA, placarB, dataFim: agora },
        });
        await tx.jogo.update({ where: { id: jogoId }, data: { status: 'FINISHED' } });
        return criada;
    });
    return { ok: true, data: { sumula, resultado: { placarA, placarB } } };
}
// Lista de súmulas finalizadas (painel administrativo)
router.get('/', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Acesso negado' });
        const sumulas = await prisma.sumula.findMany({
            where: { encerradoEm: { not: null } },
            orderBy: { encerradoEm: 'desc' },
            include: {
                arbitro: true,
                jogo: { include: { equipeA: true, equipeB: true, competicao: true, categoria: true, resultado: true } },
                _count: { select: { gols: true, cartoes: true, substituicoes: true, ocorrencias: true } },
            },
        });
        res.json(sumulas);
    }
    catch (e) {
        next(e);
    }
});
router.get('/:jogoId', async (req, res, next) => {
    try {
        const { jogoId } = req.params;
        if (req.user.role !== 'admin' && !(await arbitroAutorizado(req.user.id, jogoId))) {
            return res.status(403).json({ message: 'Aceite a escala deste jogo para acessar a súmula' });
        }
        const data = await carregar(jogoId);
        if (!data.jogo)
            return res.status(404).json({ message: 'Jogo não encontrado' });
        res.json(data);
    }
    catch (e) {
        next(e);
    }
});
router.post('/:jogoId/cadastrar', async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Apenas administradores podem cadastrar uma súmula manualmente' });
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const arbitroId = typeof body.arbitroId === 'string' && body.arbitroId ? body.arbitroId : null;
        const resultado = await finalizarSumula(req.params.jogoId, arbitroId, body);
        if (!resultado.ok)
            return res.status(resultado.error.status).json({ message: resultado.error.message });
        res.status(201).json(resultado.data);
    }
    catch (e) {
        next(e);
    }
});
router.post('/:jogoId/finalizar', async (req, res, next) => {
    try {
        const { jogoId } = req.params;
        const arbitro = await arbitroAutorizado(req.user.id, jogoId);
        if (!arbitro)
            return res.status(403).json({ message: 'Aceite a escala deste jogo para finalizar a súmula' });
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const resultado = await finalizarSumula(jogoId, arbitro.id, body);
        if (!resultado.ok)
            return res.status(resultado.error.status).json({ message: resultado.error.message });
        res.status(201).json(resultado.data);
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
