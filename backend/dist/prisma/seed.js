"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    const passwordHash = await bcryptjs_1.default.hash('admin123', 10);
    await prisma.user.upsert({
        where: { email: 'admin@evento.com' },
        update: {},
        create: { email: 'admin@evento.com', passwordHash, role: 'admin' },
    });
    const modalidades = [
        { chave: 'futebol', nome: 'Futebol', icone: '⚽' },
        { chave: 'futsal', nome: 'Futsal', icone: '🥅' },
        { chave: 'corrida_5km', nome: 'Corrida 5 km', icone: '🏃' },
        { chave: 'corrida_10km', nome: 'Corrida 10 km', icone: '🏃' },
        { chave: 'beach_tennis', nome: 'Tênis de praia', icone: '🎾' },
        { chave: 'outros', nome: 'Outros eventos', icone: '🏆' },
    ];
    for (const mod of modalidades) {
        await prisma.modalidadeEsportiva.upsert({
            where: { chave: mod.chave },
            update: { nome: mod.nome, icone: mod.icone },
            create: mod,
        });
        const nome = `${mod.chave} 2026`;
        const exists = await prisma.competicao.findFirst({ where: { nome } });
        if (!exists) {
            await prisma.competicao.create({
                data: {
                    nome,
                    modalidade: mod.chave,
                    descricao: `Competição de ${mod.chave} para o ano de 2026`,
                    status: 'ACTIVE',
                    dataInicio: new Date('2026-09-01'),
                    dataFim: new Date('2026-12-31'),
                },
            });
        }
    }
    // --- Dados de demonstração: árbitro + jogo com escala pendente ---
    const arbUser = await prisma.user.upsert({
        where: { email: 'arbitro@evento.com' },
        update: {},
        create: { email: 'arbitro@evento.com', passwordHash: await bcryptjs_1.default.hash('arbitro123', 10), role: 'referee' },
    });
    const arbitro = (await prisma.arbitro.findUnique({ where: { userId: arbUser.id } })) ??
        (await prisma.arbitro.create({
            data: { userId: arbUser.id, name: 'Carlos Árbitro', certificationLevel: 'FMF', contact: '(37) 99999-0000' },
        }));
    const futsal = await prisma.competicao.findFirstOrThrow({ where: { nome: 'futsal 2026' } });
    const categoria = (await prisma.categoria.findFirst({ where: { competicaoId: futsal.id, nome: 'Sub-13' } })) ??
        (await prisma.categoria.create({ data: { competicaoId: futsal.id, nome: 'Sub-13', idadeMax: 13 } }));
    const equipe = async (nome) => (await prisma.equipe.findFirst({ where: { nome } })) ??
        (await prisma.equipe.create({ data: { nome, categoriaId: categoria.id } }));
    const boston = await equipe('Boston');
    const itabirito = await equipe('Itabirito');
    const elenco = {
        Boston: ['Lucas Andrade', 'Pedro Henrique', 'Mateus Silva', 'Gabriel Souza', 'Rafael Costa', 'Thiago Lima'],
        Itabirito: ['João Victor', 'Bruno Alves', 'Felipe Rocha', 'Davi Martins', 'Enzo Ribeiro', 'Caio Nunes'],
    };
    for (const [time, nomes] of Object.entries(elenco)) {
        const eq = time === 'Boston' ? boston : itabirito;
        if ((await prisma.atleta.count({ where: { equipeId: eq.id } })) === 0) {
            await prisma.atleta.createMany({
                data: nomes.map((name, i) => ({ name, equipeId: eq.id, numeroCamisa: i + 1 })),
            });
        }
    }
    if (!(await prisma.jogo.findFirst({ where: { equipeAId: boston.id, equipeBId: itabirito.id } }))) {
        const jogo = await prisma.jogo.create({
            data: {
                competicaoId: futsal.id,
                categoriaId: categoria.id,
                equipeAId: boston.id,
                equipeBId: itabirito.id,
                dataHora: new Date('2026-11-21T14:00:00-03:00'),
                local: 'Ginásio Municipal de Luz',
            },
        });
        await prisma.escala.create({ data: { jogoId: jogo.id, arbitroId: arbitro.id } });
    }
    // --- Histórico de DEMONSTRAÇÃO (competições encerradas) para ranking e maiores vencedores ---
    const nomesExtras = ['Luz Futsal', 'Estrela do Norte'];
    for (const nome of nomesExtras) {
        const eq = await equipe(nome);
        if ((await prisma.atleta.count({ where: { equipeId: eq.id } })) === 0) {
            await prisma.atleta.createMany({
                data: ['Atleta A', 'Atleta B', 'Atleta C', 'Atleta D'].map((l, i) => ({ name: `${nome} — ${l}`, equipeId: eq.id, numeroCamisa: i + 1 })),
            });
        }
    }
    const luz = await equipe('Luz Futsal');
    const estrela = await equipe('Estrela do Norte');
    const hist = [
        { ano: 2025, jogos: [[boston, itabirito, 3, 1], [luz, estrela, 2, 2], [boston, luz, 2, 0], [itabirito, estrela, 4, 1], [boston, estrela, 1, 0], [itabirito, luz, 1, 1]] },
        { ano: 2024, jogos: [[itabirito, boston, 2, 1], [luz, estrela, 1, 0], [itabirito, luz, 3, 0], [boston, estrela, 2, 1], [itabirito, estrela, 2, 0], [boston, luz, 0, 0]] },
    ];
    for (const h of hist) {
        const nome = `Circuito de Futsal ${h.ano} (demonstração)`;
        if (await prisma.competicao.findFirst({ where: { nome } }))
            continue;
        const comp = await prisma.competicao.create({
            data: {
                nome, modalidade: 'futsal', cidade: 'Luz/MG', status: 'CLOSED',
                descricao: 'Dados fictícios para demonstração do ranking.',
                dataInicio: new Date(`${h.ano}-03-01`), dataFim: new Date(`${h.ano}-11-30`),
                categorias: { create: { nome: 'Sub-13', valorInscricao: 300 } },
            },
            include: { categorias: true },
        });
        const cat = comp.categorias[0];
        for (const [i, [a, b, ga, gb]] of h.jogos.entries()) {
            const jogo = await prisma.jogo.create({
                data: {
                    competicaoId: comp.id, categoriaId: cat.id, equipeAId: a.id, equipeBId: b.id, status: 'FINISHED',
                    dataHora: new Date(`${h.ano}-0${3 + (i % 6)}-15T14:00:00-03:00`), local: 'Ginásio Municipal de Luz',
                },
            });
            const atletasA = await prisma.atleta.findMany({ where: { equipeId: a.id }, orderBy: { numeroCamisa: 'asc' } });
            const atletasB = await prisma.atleta.findMany({ where: { equipeId: b.id }, orderBy: { numeroCamisa: 'asc' } });
            const gols = [
                ...Array.from({ length: ga }, (_, k) => ({ atletaId: atletasA[(i + k) % atletasA.length].id, minuto: 5 + k * 9 })),
                ...Array.from({ length: gb }, (_, k) => ({ atletaId: atletasB[(i + k) % atletasB.length].id, minuto: 8 + k * 11 })),
            ];
            await prisma.sumula.create({
                data: { jogoId: jogo.id, arbitroId: arbitro.id, encerradoEm: jogo.dataHora, gols: { create: gols } },
            });
            await prisma.resultado.create({ data: { jogoId: jogo.id, placarA: ga, placarB: gb, dataFim: jogo.dataHora } });
        }
    }
    // Categoria padrão (com taxa de inscrição) para cada competição
    const taxas = {
        futebol: 250, futsal: 300, corrida_5km: 90, corrida_10km: 110, beach_tennis: 120, outros: 80,
    };
    for (const c of await prisma.competicao.findMany({ include: { categorias: true } })) {
        const valor = taxas[c.modalidade] ?? 80;
        const geral = c.categorias.find((x) => x.nome === 'Geral');
        if (!geral && !(c.modalidade === 'futsal' && c.categorias.length > 0)) {
            await prisma.categoria.create({ data: { competicaoId: c.id, nome: 'Geral', valorInscricao: valor } });
        }
        for (const cat of c.categorias) {
            if (Number(cat.valorInscricao) === 0) {
                await prisma.categoria.update({ where: { id: cat.id }, data: { valorInscricao: valor } });
            }
        }
    }
    const jogosComEquipes = await prisma.jogo.findMany({
        select: { categoriaId: true, equipeAId: true, equipeBId: true },
    });
    const participacoes = new Map();
    for (const jogo of jogosComEquipes) {
        for (const equipeId of [jogo.equipeAId, jogo.equipeBId]) {
            if (equipeId)
                participacoes.set(`${equipeId}:${jogo.categoriaId}`, { equipeId, categoriaId: jogo.categoriaId });
        }
    }
    const equipeIds = [...new Set([...participacoes.values()].map(({ equipeId }) => equipeId))];
    const equipesComJogo = await prisma.equipe.findMany({
        where: { id: { in: equipeIds } },
        select: { id: true, nome: true },
    });
    if (equipesComJogo.length !== equipeIds.length) {
        throw new Error('Uma equipe de um jogo não foi encontrada ao preparar os dados de súmula.');
    }
    const equipesPorId = new Map(equipesComJogo.map((equipe) => [equipe.id, equipe]));
    const atletasPorEquipe = new Map();
    for (const item of equipesComJogo) {
        const atletas = await prisma.atleta.findMany({
            where: { equipeId: item.id },
            select: { id: true, numeroCamisa: true },
        });
        const numerosUsados = new Set(atletas.map(({ numeroCamisa }) => numeroCamisa).filter((numero) => numero != null));
        while (atletas.length < 22) {
            let numeroCamisa = atletas.length + 1;
            while (numerosUsados.has(numeroCamisa))
                numeroCamisa += 1;
            const atleta = await prisma.atleta.create({
                data: {
                    equipeId: item.id,
                    numeroCamisa,
                    name: `Atleta de demonstração ${numeroCamisa} · ${item.nome}`,
                },
                select: { id: true },
            });
            atletas.push({ id: atleta.id, numeroCamisa });
            numerosUsados.add(numeroCamisa);
        }
        atletasPorEquipe.set(item.id, atletas.map(({ id }) => ({ id })));
    }
    const categoriaIds = [...new Set([...participacoes.values()].map(({ categoriaId }) => categoriaId))];
    const categoriasPorId = new Map((await prisma.categoria.findMany({
        where: { id: { in: categoriaIds } },
        select: { id: true, valorInscricao: true },
    })).map((categoria) => [categoria.id, categoria]));
    if (categoriasPorId.size !== categoriaIds.length) {
        throw new Error('Uma categoria de jogo não foi encontrada ao preparar os dados de súmula.');
    }
    for (const { equipeId, categoriaId } of participacoes.values()) {
        const equipe = equipesPorId.get(equipeId);
        const categoria = categoriasPorId.get(categoriaId);
        const atletas = atletasPorEquipe.get(equipeId);
        if (!equipe || !categoria || !atletas) {
            throw new Error('Não foi possível carregar os dados de uma equipe/categoria para a súmula.');
        }
        const nomeTreinador = `Treinador de demonstração · ${equipe.nome}`;
        const nomeAuxiliares = `Auxiliar técnico de demonstração · ${equipe.nome}`;
        const nomePreparador = `Preparador físico de demonstração · ${equipe.nome}`;
        const equipeCategoria = await prisma.equipeCategoria.upsert({
            where: { equipeId_categoriaId: { equipeId, categoriaId } },
            create: {
                equipeId,
                categoriaId,
                valorInscricao: categoria.valorInscricao,
                statusPagamento: Number(categoria.valorInscricao) > 0 ? 'PENDENTE' : 'ISENTO',
                treinador: nomeTreinador,
                auxiliares: nomeAuxiliares,
                preparadorFisico: nomePreparador,
            },
            update: {},
        });
        await prisma.equipeCategoria.update({
            where: { id: equipeCategoria.id },
            data: {
                treinador: equipeCategoria.treinador || nomeTreinador,
                auxiliares: equipeCategoria.auxiliares || nomeAuxiliares,
                preparadorFisico: equipeCategoria.preparadorFisico || nomePreparador,
            },
        });
        await prisma.equipeCategoriaAtleta.createMany({
            data: atletas.map(({ id }) => ({ equipeCategoriaId: equipeCategoria.id, atletaId: id })),
            skipDuplicates: true,
        });
        const comissaoSeed = [
            { nome: `Massagista de demonstração · ${equipe.nome}`, cargo: 'Massagista' },
            { nome: `Fisioterapeuta de demonstração · ${equipe.nome}`, cargo: 'Fisioterapeuta' },
            { nome: `Delegado de demonstração · ${equipe.nome}`, cargo: 'Delegado' },
        ];
        const membros = [];
        for (const item of comissaoSeed) {
            const membro = await prisma.membroComissao.findFirst({
                where: { equipeId, nome: item.nome },
                select: { id: true },
            }) ?? await prisma.membroComissao.create({
                data: { equipeId, nome: item.nome, cargo: item.cargo },
                select: { id: true },
            });
            membros.push({ equipeCategoriaId: equipeCategoria.id, membroId: membro.id, funcao: item.cargo });
        }
        await prisma.equipeCategoriaComissao.createMany({ data: membros, skipDuplicates: true });
    }
    console.log(`Dados de súmula preparados para ${participacoes.size} participações em jogos.`);
    console.log('Seed concluído (admin@evento.com / admin123, arbitro@evento.com / arbitro123)');
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(() => prisma.$disconnect());
