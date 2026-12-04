import { prisma } from "../prisma.js";
import { avancar } from "./competencia.js";

type LancamentoFino = {
  id: string;
  valorCentavos: number;
  tipo: string;
  categoriaId: string | null;
  membroId: string;
  contaId: string | null;
  cartaoId: string | null;
  data: Date;
};

const SELECT_FINO = {
  id: true,
  valorCentavos: true,
  tipo: true,
  categoriaId: true,
  membroId: true,
  contaId: true,
  cartaoId: true,
  data: true,
} as const;

export interface ValorPorGrupo {
  chave: string;
  rotulo: string;
  receitaCentavos: number;
  despesaCentavos: number;
  categoriaId?: string | null;
}

function apenasReceitaEDespesa(lancamentos: LancamentoFino[]) {
  return lancamentos.filter((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA");
}

function paraValorPorGrupo(
  lancamentos: LancamentoFino[],
  chaveDe: (l: LancamentoFino) => string,
  rotuloDe: (chave: string) => string,
  categoriaDe?: (chave: string) => string | null,
): ValorPorGrupo[] {
  const grupos = new Map<string, { receita: number; despesa: number }>();
  for (const l of apenasReceitaEDespesa(lancamentos)) {
    const chave = chaveDe(l);
    const atual = grupos.get(chave) ?? { receita: 0, despesa: 0 };
    if (l.tipo === "RECEITA") atual.receita += l.valorCentavos;
    else atual.despesa += l.valorCentavos;
    grupos.set(chave, atual);
  }
  return Array.from(grupos.entries())
    .map(([chave, v]) => ({
      chave,
      rotulo: rotuloDe(chave),
      receitaCentavos: v.receita,
      despesaCentavos: v.despesa,
      categoriaId: categoriaDe ? categoriaDe(chave) : undefined,
    }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

export function totalPeriodo(lancamentos: LancamentoFino[]): number {
  return lancamentos
    .filter((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA")
    .reduce((acc, l) => acc + l.valorCentavos, 0);
}

export function totalReceita(lancamentos: LancamentoFino[]): number {
  return lancamentos.filter((l) => l.tipo === "RECEITA").reduce((acc, l) => acc + l.valorCentavos, 0);
}

export function totalDespesa(lancamentos: LancamentoFino[]): number {
  return Math.abs(lancamentos.filter((l) => l.tipo === "DESPESA").reduce((acc, l) => acc + l.valorCentavos, 0));
}

async function lancamentosDoMes(mes: string, categoriaId?: string): Promise<LancamentoFino[]> {
  return prisma.lancamento.findMany({
    where: { competencia: mes, ...(categoriaId ? { categoriaId } : {}) },
    select: SELECT_FINO,
  });
}

async function lancamentosAteMes(mes: string, categoriaId?: string): Promise<LancamentoFino[]> {
  return prisma.lancamento.findMany({
    where: { competencia: { lte: mes }, ...(categoriaId ? { categoriaId } : {}) },
    select: SELECT_FINO,
  });
}

async function lancamentosDoAno(ano: number, categoriaId?: string): Promise<LancamentoFino[]> {
  return prisma.lancamento.findMany({
    where: {
      competencia: { gte: `${ano}-01`, lte: `${ano}-12` },
      ...(categoriaId ? { categoriaId } : {}),
    },
    select: SELECT_FINO,
  });
}

/** Leitura pura: contas ativas que aparecem no patrimônio, saldo inicial + lançamentos até o fim do mês. */
export async function saldoTotalContas(mes: string): Promise<number | null> {
  const contas = await prisma.conta.findMany({
    where: { ativa: true, apareceNoPatrimonio: true },
  });
  if (contas.length === 0) return null;

  const fimDoMes = new Date(avancar(mes, 1) + "-01T00:00:00.000Z");
  let total = 0;
  for (const conta of contas) {
    const agregado = await prisma.lancamento.aggregate({
      where: { contaId: conta.id, data: { lt: fimDoMes } },
      _sum: { valorCentavos: true },
    });
    total += conta.saldoInicialCentavos + (agregado._sum.valorCentavos ?? 0);
  }
  return total;
}

function montarBlocos(lancamentos: LancamentoFino[], categorias: Map<string, string>, membros: Map<string, string>, contas: Map<string, string>) {
  const porCategoria = paraValorPorGrupo(
    lancamentos,
    (l) => l.categoriaId ?? "__sem_categoria__",
    (chave) => (chave === "__sem_categoria__" ? "Sem categoria" : categorias.get(chave) ?? "Sem categoria"),
    (chave) => (chave === "__sem_categoria__" ? null : chave),
  );
  const porMembro = paraValorPorGrupo(
    lancamentos,
    (l) => l.membroId,
    (chave) => membros.get(chave) ?? "—",
  );
  const porConta = paraValorPorGrupo(
    lancamentos,
    (l) => l.contaId ?? l.cartaoId ?? "__sem_conta__",
    (chave) => contas.get(chave) ?? "—",
  );
  return { porCategoria, porMembro, porConta };
}

export async function dashboardMensal(mes: string, categoriaId?: string) {
  const [doMes, ateMes, saldoEmContas, categorias, membros, contas] = await Promise.all([
    lancamentosDoMes(mes, categoriaId),
    lancamentosAteMes(mes, categoriaId),
    saldoTotalContas(mes),
    prisma.categoria.findMany(),
    prisma.membro.findMany(),
    prisma.conta.findMany(),
  ]);

  const categoriasMap = new Map(categorias.map((c) => [c.id, c.nome]));
  const membrosMap = new Map(membros.map((m) => [m.id, m.nome]));
  const contasMap = new Map(contas.map((c) => [c.id, c.nome]));

  const doMesReceitaDespesa = apenasReceitaEDespesa(doMes);
  const receitas = montarBlocos(
    doMesReceitaDespesa.filter((l) => l.tipo === "RECEITA"),
    categoriasMap,
    membrosMap,
    contasMap,
  );
  const despesas = montarBlocos(
    doMesReceitaDespesa.filter((l) => l.tipo === "DESPESA"),
    categoriasMap,
    membrosMap,
    contasMap,
  );

  return {
    mes,
    saldoDoMes: totalPeriodo(doMes),
    saldoAcumulado: totalPeriodo(ateMes),
    saldoEmContas,
    totalReceita: totalReceita(doMes),
    totalDespesa: totalDespesa(doMes),
    receitas,
    despesas,
  };
}

const GRUPO_SEM_CATEGORIA = {
  id: "00000000-0000-7000-8000-00000000fffe",
  nome: "Sem categoria",
  tipo: "DESPESA",
  ordem: Number.MAX_SAFE_INTEGER,
};

export async function dashboardAnual(ano: number, categoriaId?: string) {
  const [lancamentos, categorias, grupos] = await Promise.all([
    lancamentosDoAno(ano, categoriaId),
    prisma.categoria.findMany(),
    prisma.grupo.findMany({ orderBy: { ordem: "asc" } }),
  ]);

  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const porCategoria = apenasReceitaEDespesa(lancamentos).filter(
    (l) => l.categoriaId != null && categoriaPorId.has(l.categoriaId),
  );
  const semCategoria = apenasReceitaEDespesa(lancamentos).filter(
    (l) => l.categoriaId == null || !categoriaPorId.has(l.categoriaId),
  );

  const valoresPorCategoria = paraValorPorGrupo(
    porCategoria,
    (l) => l.categoriaId!,
    (chave) => categoriaPorId.get(chave)!.nome,
  );

  const gruposComCategorias = grupos.map((g) => ({
    grupoId: g.id,
    nome: g.nome,
    tipo: g.tipo,
    ordem: g.ordem,
    categorias: valoresPorCategoria.filter((v) => categoriaPorId.get(v.chave)?.grupoId === g.id),
  }));

  if (semCategoria.length > 0) {
    const total = { receita: 0, despesa: 0 };
    for (const l of semCategoria) {
      if (l.tipo === "RECEITA") total.receita += l.valorCentavos;
      else total.despesa += l.valorCentavos;
    }
    gruposComCategorias.push({
      grupoId: GRUPO_SEM_CATEGORIA.id,
      nome: GRUPO_SEM_CATEGORIA.nome,
      tipo: GRUPO_SEM_CATEGORIA.tipo,
      ordem: GRUPO_SEM_CATEGORIA.ordem,
      categorias: [
        {
          chave: "__sem_categoria__",
          rotulo: "Sem categoria",
          receitaCentavos: total.receita,
          despesaCentavos: total.despesa,
          categoriaId: null,
        },
      ],
    });
  }

  const todasReceitaDespesa = apenasReceitaEDespesa(lancamentos);
  return {
    ano,
    acumulado: totalPeriodo(todasReceitaDespesa),
    despesaAno: totalDespesa(todasReceitaDespesa),
    receitaAno: totalReceita(todasReceitaDespesa),
    grupos: gruposComCategorias.filter((g) => g.categorias.length > 0),
  };
}

export async function detalheCategoria(categoriaId: string, mes: string, tipo: "RECEITA" | "DESPESA") {
  return prisma.lancamento.findMany({
    where: { categoriaId, competencia: mes, tipo },
    include: { conta: true, cartao: true, membro: true },
    orderBy: { data: "desc" },
  });
}
