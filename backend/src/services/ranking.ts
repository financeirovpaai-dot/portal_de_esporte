import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** Pontos do Ranking Plataforma (regra de negócio — validar com o cliente). */
export const PONTOS = { participacao: 10, vitoria: 3, empate: 1, titulo: 100, vice: 50, terceiro: 30 };

export interface LinhaClassificacao {
  posicao: number; equipeId: string; equipe: string;
  pj: number; v: number; e: number; d: number; gp: number; gc: number; sg: number; pts: number;
}

/** Classificação por pontos corridos: 3 por vitória, 1 por empate; desempate por saldo, gols pró e nome. */
export async function classificacao(competicaoId: string, categoriaId?: string): Promise<LinhaClassificacao[]> {
  const jogos = await prisma.jogo.findMany({
    where: { competicaoId, ...(categoriaId ? { categoriaId } : {}), status: 'FINISHED', resultado: { isNot: null } },
    include: { equipeA: true, equipeB: true, resultado: true },
  });

  const mapa = new Map<string, LinhaClassificacao>();
  const linha = (id: string, nome: string) => {
    if (!mapa.has(id)) mapa.set(id, { posicao: 0, equipeId: id, equipe: nome, pj: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0, pts: 0 });
    return mapa.get(id)!;
  };

  for (const j of jogos) {
    if (!j.equipeA || !j.equipeB || !j.resultado) continue;
    const a = linha(j.equipeA.id, j.equipeA.nome);
    const b = linha(j.equipeB.id, j.equipeB.nome);
    const { placarA, placarB } = j.resultado;
    a.pj++; b.pj++;
    a.gp += placarA; a.gc += placarB; b.gp += placarB; b.gc += placarA;
    if (placarA > placarB) { a.v++; b.d++; }
    else if (placarA < placarB) { b.v++; a.d++; }
    else { a.e++; b.e++; }
  }

  const linhas = [...mapa.values()].map((l) => ({ ...l, sg: l.gp - l.gc, pts: l.v * PONTOS.vitoria + l.e * PONTOS.empate }));
  linhas.sort((x, y) => y.pts - x.pts || y.sg - x.sg || y.gp - x.gp || x.equipe.localeCompare(y.equipe, 'pt-BR'));
  linhas.forEach((l, i) => (l.posicao = i + 1));
  return linhas;
}

export interface LinhaArtilharia { posicao: number; atletaId: string; atleta: string; equipe: string | null; gols: number }

/** Artilharia: gols a favor (gol contra não conta para o atleta). */
export async function artilharia(competicaoId: string, categoriaId?: string, limite = 10): Promise<LinhaArtilharia[]> {
  const gols = await prisma.gol.findMany({
    where: { tipo: { not: 'OWN' }, sumula: { jogo: { competicaoId, ...(categoriaId ? { categoriaId } : {}) } } },
    include: { atleta: { select: { name: true, equipe: { select: { nome: true } } } } },
  });
  const mapa = new Map<string, LinhaArtilharia>();
  for (const g of gols) {
    const l = mapa.get(g.atletaId) ?? { posicao: 0, atletaId: g.atletaId, atleta: g.atleta.name, equipe: g.atleta.equipe?.nome ?? null, gols: 0 };
    l.gols++;
    mapa.set(g.atletaId, l);
  }
  const lista = [...mapa.values()].sort((a, b) => b.gols - a.gols || a.atleta.localeCompare(b.atleta, 'pt-BR')).slice(0, limite);
  lista.forEach((l, i) => (l.posicao = i + 1));
  return lista;
}

export interface Filtros { modalidade?: string; ano?: number; cidade?: string; categoria?: string }

export interface LinhaRanking {
  posicao: number; equipeId: string; equipe: string;
  participacoes: number; titulos: number; vices: number; terceiros: number; finais: number;
  vitorias: number; empates: number; pontos: number;
}

/**
 * Ranking Plataforma (histórico). Cada categoria de cada competição com jogos finalizados é uma "disputa".
 * Título/vice/3º só contam quando a competição está ENCERRADA (status CLOSED).
 */
export async function rankingPlataforma(f: Filtros = {}): Promise<LinhaRanking[]> {
  const competicoes = await prisma.competicao.findMany({
    where: {
      ...(f.modalidade ? { modalidade: f.modalidade } : {}),
      ...(f.cidade ? { cidade: { equals: f.cidade, mode: 'insensitive' as const } } : {}),
      ...(f.ano ? { dataInicio: { gte: new Date(Date.UTC(f.ano, 0, 1)), lt: new Date(Date.UTC(f.ano + 1, 0, 1)) } } : {}),
    },
    include: { categorias: f.categoria ? { where: { nome: { equals: f.categoria, mode: 'insensitive' as const } } } : true },
  });

  const acc = new Map<string, LinhaRanking>();
  for (const comp of competicoes) {
    for (const cat of comp.categorias) {
      const tabela = await classificacao(comp.id, cat.id);
      const encerrada = comp.status === 'CLOSED';
      for (const l of tabela) {
        const r = acc.get(l.equipeId) ?? { posicao: 0, equipeId: l.equipeId, equipe: l.equipe, participacoes: 0, titulos: 0, vices: 0, terceiros: 0, finais: 0, vitorias: 0, empates: 0, pontos: 0 };
        r.participacoes++;
        r.vitorias += l.v;
        r.empates += l.e;
        r.pontos += PONTOS.participacao + l.v * PONTOS.vitoria + l.e * PONTOS.empate;
        if (encerrada && l.posicao === 1) { r.titulos++; r.finais++; r.pontos += PONTOS.titulo; }
        if (encerrada && l.posicao === 2) { r.vices++; r.finais++; r.pontos += PONTOS.vice; }
        if (encerrada && l.posicao === 3) { r.terceiros++; r.pontos += PONTOS.terceiro; }
        acc.set(l.equipeId, r);
      }
    }
  }

  const lista = [...acc.values()].sort((a, b) => b.pontos - a.pontos || b.titulos - a.titulos || a.equipe.localeCompare(b.equipe, 'pt-BR'));
  lista.forEach((l, i) => (l.posicao = i + 1));
  return lista;
}

/** Maiores vencedores: só quem tem título, ordenado por títulos, depois finais e pontos. */
export async function maioresVencedores(f: Filtros = {}): Promise<LinhaRanking[]> {
  const lista = (await rankingPlataforma(f))
    .filter((l) => l.titulos > 0)
    .sort((a, b) => b.titulos - a.titulos || b.finais - a.finais || b.pontos - a.pontos || a.equipe.localeCompare(b.equipe, 'pt-BR'));
  lista.forEach((l, i) => (l.posicao = i + 1));
  return lista;
}

export async function opcoesFiltros() {
  const competicoes = await prisma.competicao.findMany({ include: { categorias: true } });
  const uniq = (xs: (string | number | null | undefined)[]) => [...new Set(xs.filter((x) => x != null && x !== ''))] as (string | number)[];
  return {
    anos: (uniq(competicoes.map((c) => c.dataInicio?.getUTCFullYear())) as number[]).sort((a, b) => b - a),
    cidades: (uniq(competicoes.map((c) => c.cidade)) as string[]).sort(),
    categorias: (uniq(competicoes.flatMap((c) => c.categorias.map((k) => k.nome))) as string[]).sort(),
  };
}
