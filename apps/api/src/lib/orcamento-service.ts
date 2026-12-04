import { prisma } from "../prisma.js";

interface Item {
  valorCentavos: number;
}

export function estaVazio(item: Item | null | undefined): boolean {
  return !item || item.valorCentavos === 0;
}

export function estaAjustado(valorMes: number | null | undefined, padrao: number | null | undefined): boolean {
  if (padrao == null || padrao === 0) return false;
  if (valorMes == null || valorMes === 0) return false;
  return valorMes !== padrao;
}

async function upsert(categoriaId: string, ano: number, mes: number, valorCentavos: number, sobrescrito: boolean) {
  return prisma.orcamentoItem.upsert({
    where: { ano_mes_categoriaId: { ano, mes, categoriaId } },
    create: { ano, mes, categoriaId, valorCentavos, sobrescrito },
    update: { valorCentavos, sobrescrito },
  });
}

export async function getItem(categoriaId: string, ano: number, mes: number) {
  return prisma.orcamentoItem.findUnique({
    where: { ano_mes_categoriaId: { ano, mes, categoriaId } },
  });
}

export async function listAno(ano: number) {
  return prisma.orcamentoItem.findMany({ where: { ano } });
}

export async function primeiroAno(): Promise<number | null> {
  const r = await prisma.orcamentoItem.aggregate({ _min: { ano: true } });
  return r._min.ano ?? null;
}

/** RN-12: grava janeiro (padrão) + preenche só os meses 2-12 que estão vazios. */
export async function definirPadrao(categoriaId: string, ano: number, valorCentavos: number) {
  const janeiroAtual = await getItem(categoriaId, ano, 1);
  const escritas: Promise<unknown>[] = [];
  if (!janeiroAtual || janeiroAtual.valorCentavos !== valorCentavos || janeiroAtual.sobrescrito) {
    escritas.push(upsert(categoriaId, ano, 1, valorCentavos, false));
  }
  let preenchidos = 0;
  let mantidos = 0;
  for (let mes = 2; mes <= 12; mes++) {
    const atual = await getItem(categoriaId, ano, mes);
    if (estaVazio(atual)) {
      if (valorCentavos !== 0) {
        escritas.push(upsert(categoriaId, ano, mes, valorCentavos, false));
        preenchidos++;
      }
    } else {
      mantidos++;
    }
  }
  await Promise.all(escritas);
  return { preenchidos, mantidos };
}

/** Grava 1 mês específico (2-12). */
export async function definirMes(categoriaId: string, ano: number, mes: number, valorCentavos: number) {
  if (mes < 2 || mes > 12) throw new Error("definirMes só aceita mês 2-12 (mês 1 é o padrão)");
  const padrao = await getItem(categoriaId, ano, 1);
  const sobrescrito = padrao == null || padrao.valorCentavos !== valorCentavos;
  return upsert(categoriaId, ano, mes, valorCentavos, sobrescrito);
}

/** Copia o padrão (janeiro) para um mês (2-12). Falha se não há padrão definido. */
export async function restaurarPadrao(categoriaId: string, ano: number, mes: number) {
  const janeiro = await getItem(categoriaId, ano, 1);
  if (estaVazio(janeiro)) throw new Error("Categoria não tem padrão definido para este ano");
  return upsert(categoriaId, ano, mes, janeiro!.valorCentavos, false);
}

/** Grava `valorCentavos` em mesInicial e em todos os meses seguintes até dezembro, sobrescrevendo. */
export async function aplicarAPartirDe(
  categoriaId: string,
  ano: number,
  mesInicial: number,
  valorCentavos: number,
): Promise<number> {
  const padrao = mesInicial === 1 ? valorCentavos : (await getItem(categoriaId, ano, 1))?.valorCentavos ?? null;
  const escritas = [];
  for (let mes = mesInicial; mes <= 12; mes++) {
    const sobrescrito = mes !== 1 && mesInicial !== 1 && (padrao == null || padrao !== valorCentavos);
    escritas.push(upsert(categoriaId, ano, mes, valorCentavos, sobrescrito));
  }
  await Promise.all(escritas);
  return escritas.length;
}

/** Preview sem gravar: quantos meses de mesInicial..12 têm valor não-vazio e diferente de `valorCentavos`. */
export async function contarSubstituicoes(
  categoriaId: string,
  ano: number,
  mesInicial: number,
  valorCentavos: number,
): Promise<number> {
  let n = 0;
  for (let mes = mesInicial; mes <= 12; mes++) {
    const atual = await getItem(categoriaId, ano, mes);
    if (!estaVazio(atual) && atual!.valorCentavos !== valorCentavos) n++;
  }
  return n;
}

/** Copia orçamento de anoOrigem -> anoDestino: só valores != 0, só para meses vazios do destino. */
export async function copiarDoAno(anoOrigem: number, anoDestino: number) {
  if (anoOrigem === anoDestino) throw new Error("Ano de origem e destino devem ser diferentes");
  const itensOrigem = await prisma.orcamentoItem.findMany({
    where: { ano: anoOrigem, valorCentavos: { not: 0 } },
    orderBy: [{ categoriaId: "asc" }, { mes: "asc" }],
  });
  let copiados = 0;
  let mantidos = 0;
  for (const item of itensOrigem) {
    const destino = await getItem(item.categoriaId, anoDestino, item.mes);
    if (estaVazio(destino)) {
      await upsert(item.categoriaId, anoDestino, item.mes, item.valorCentavos, item.sobrescrito);
      copiados++;
    } else {
      mantidos++;
    }
  }
  return { copiados, mantidos };
}

async function categoriasComPadrao(ano: number) {
  return prisma.orcamentoItem.findMany({
    where: { ano, mes: 1, valorCentavos: { not: 0 } },
  });
}

/** "Forçar padrão em todos os meses": copia o padrão de cada categoria que tem padrão para 2-12, sobrescrevendo. */
export async function forcarPadrao(ano: number) {
  const padroes = await categoriasComPadrao(ano);
  let categoriasAlteradas = 0;
  let mesesAlterados = 0;
  for (const padrao of padroes) {
    let categoriaMudou = false;
    for (let mes = 2; mes <= 12; mes++) {
      const atual = await getItem(padrao.categoriaId, ano, mes);
      if (!atual || atual.valorCentavos !== padrao.valorCentavos) {
        await upsert(padrao.categoriaId, ano, mes, padrao.valorCentavos, false);
        mesesAlterados++;
        categoriaMudou = true;
      }
    }
    if (categoriaMudou) categoriasAlteradas++;
  }
  return { categorias: categoriasAlteradas, meses: mesesAlterados };
}

export async function contarForcarPadrao(ano: number) {
  const padroes = await categoriasComPadrao(ano);
  let categorias = 0;
  let meses = 0;
  for (const padrao of padroes) {
    let mudou = false;
    for (let mes = 2; mes <= 12; mes++) {
      const atual = await getItem(padrao.categoriaId, ano, mes);
      if (!atual || atual.valorCentavos !== padrao.valorCentavos) {
        meses++;
        mudou = true;
      }
    }
    if (mudou) categorias++;
  }
  return { categorias, meses };
}

export function mesesAnteriores(mesAAAAMM: string, quantidade: number): string[] {
  const [ano, mes] = mesAAAAMM.split("-").map(Number);
  const resultado: string[] = [];
  let totalMeses = ano * 12 + (mes - 1);
  for (let i = 0; i < quantidade; i++) {
    totalMeses--;
    const a = Math.floor(totalMeses / 12);
    const m = (((totalMeses % 12) + 12) % 12) + 1;
    resultado.unshift(`${a}-${String(m).padStart(2, "0")}`);
  }
  return resultado;
}

export function mesesFechados(hojeIso: string, quantidade: number): string[] {
  return mesesAnteriores(hojeIso.slice(0, 7), quantidade);
}

/** Gasto líquido (positivo) por categoria em um único mês (competência). Só DESPESA com categoria. */
export async function realizadoPorCategoria(mes: string): Promise<Record<string, number>> {
  const lancamentos = await prisma.lancamento.findMany({
    where: { competencia: mes, tipo: "DESPESA", categoriaId: { not: null } },
    select: { categoriaId: true, valorCentavos: true },
  });
  const porCategoria: Record<string, number> = {};
  for (const l of lancamentos) {
    const id = l.categoriaId!;
    porCategoria[id] = (porCategoria[id] ?? 0) - l.valorCentavos; // valor de DESPESA é negativo, inverte
  }
  for (const id of Object.keys(porCategoria)) {
    if (porCategoria[id] <= 0) delete porCategoria[id];
  }
  return porCategoria;
}

/** Média do gasto líquido por categoria nos meses dados, arredondada ao real mais próximo. */
export async function mediaGastoPorCategoria(meses: string[]): Promise<Record<string, number>> {
  if (meses.length === 0) return {};
  const lancamentos = await prisma.lancamento.findMany({
    where: { competencia: { in: meses }, tipo: "DESPESA", categoriaId: { not: null } },
    select: { categoriaId: true, valorCentavos: true },
  });
  const totalPorCategoria: Record<string, number> = {};
  for (const l of lancamentos) {
    const id = l.categoriaId!;
    totalPorCategoria[id] = (totalPorCategoria[id] ?? 0) - l.valorCentavos;
  }
  const n = meses.length;
  const resultado: Record<string, number> = {};
  for (const [categoriaId, totalCents] of Object.entries(totalPorCategoria)) {
    if (totalCents <= 0) continue;
    const reais = Math.floor((2 * totalCents + 100 * n) / (200 * n));
    if (reais > 0) resultado[categoriaId] = reais * 100;
  }
  return resultado;
}
