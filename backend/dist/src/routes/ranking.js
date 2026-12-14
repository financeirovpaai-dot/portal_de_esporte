"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const ranking_1 = require("../services/ranking");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
function filtros(q) {
    const f = {};
    if (q.modalidade) {
        const modalidade = String(q.modalidade).trim().toLowerCase();
        if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(modalidade))
            return { erro: 'Modalidade inválida' };
        f.modalidade = modalidade;
    }
    if (q.ano) {
        const ano = Number(q.ano);
        if (!Number.isInteger(ano) || ano < 1900 || ano > 2100)
            return { erro: 'Ano inválido' };
        f.ano = ano;
    }
    if (q.cidade)
        f.cidade = String(q.cidade);
    if (q.categoria)
        f.categoria = String(q.categoria);
    return f;
}
// Rotas públicas (somente leitura)
router.get('/filtros', async (_req, res, next) => {
    try {
        res.json(await (0, ranking_1.opcoesFiltros)());
    }
    catch (e) {
        next(e);
    }
});
router.get('/plataforma', async (req, res, next) => {
    try {
        const f = filtros(req.query);
        if ('erro' in f)
            return res.status(400).json({ message: f.erro });
        res.json({ regras: ranking_1.PONTOS, ranking: await (0, ranking_1.rankingPlataforma)(f) });
    }
    catch (e) {
        next(e);
    }
});
router.get('/maiores-vencedores', async (req, res, next) => {
    try {
        const f = filtros(req.query);
        if ('erro' in f)
            return res.status(400).json({ message: f.erro });
        res.json(await (0, ranking_1.maioresVencedores)(f));
    }
    catch (e) {
        next(e);
    }
});
// Tabela completa de uma competição: jogos/resultados, classificação e artilharia por categoria
router.get('/competicao/:id', async (req, res, next) => {
    try {
        const comp = await prisma.competicao.findUnique({ where: { id: req.params.id }, include: { categorias: true } });
        if (!comp)
            return res.status(404).json({ message: 'Competição não encontrada' });
        const jogos = await prisma.jogo.findMany({
            where: { competicaoId: comp.id }, orderBy: { dataHora: 'asc' },
            include: {
                equipeA: {
                    select: {
                        nome: true,
                        campoEndereco: true,
                        campoNumero: true,
                        campoComplemento: true,
                        campoLatitude: true,
                        campoLongitude: true,
                    },
                },
                equipeB: { select: { nome: true } },
                categoria: true,
                resultado: true,
            },
        });
        const categorias = await Promise.all(comp.categorias.map(async (cat) => ({
            id: cat.id, nome: cat.nome,
            classificacao: await (0, ranking_1.classificacao)(comp.id, cat.id),
            artilharia: await (0, ranking_1.artilharia)(comp.id, cat.id),
        })));
        res.json({
            competicao: { id: comp.id, nome: comp.nome, modalidade: comp.modalidade, status: comp.status, cidade: comp.cidade },
            categorias,
            jogos: jogos.map((j) => ({
                id: j.id, categoria: j.categoria.nome, dataHora: j.dataHora, local: j.local, status: j.status,
                equipeA: j.equipeA?.nome, equipeB: j.equipeB?.nome,
                campoEquipeA: j.equipeA ? {
                    endereco: j.equipeA.campoEndereco,
                    numero: j.equipeA.campoNumero,
                    complemento: j.equipeA.campoComplemento,
                    latitude: j.equipeA.campoLatitude,
                    longitude: j.equipeA.campoLongitude,
                } : null,
                placar: j.resultado ? { a: j.resultado.placarA, b: j.resultado.placarB } : null,
            })),
        });
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
