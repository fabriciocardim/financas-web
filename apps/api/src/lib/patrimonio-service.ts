import { prisma } from "../prisma.js";
import { avancar } from "./competencia.js";
import { resumoFatura } from "./fatura-service.js";

const TIPOS_INVESTIMENTO = new Set(["INVESTIMENTO", "PREVIDENCIA"]);

interface AvaliacaoFina {
  competencia: string;
  valorCentavos: number;
}

interface AtivoFino {
  dataAquisicao: Date;
  valorAquisicaoCentavos: number;
}

/**
 * Avaliação mais recente com competência <= mês, ou o valor de aquisição se ainda não houver
 * nenhuma; null se o ativo não existia ainda nesse mês (dataAquisicao posterior ao mês consultado).
 */
export function valorParaMes(ativo: AtivoFino, avaliacoes: AvaliacaoFina[], mes: string): number | null {
  if (ativo.dataAquisicao.toISOString().slice(0, 7) > mes) return null;
  return sugerirAvaliacao(ativo, avaliacoes, mes);
}

/** O que sugerir pra um mês sem avaliação própria — última avaliação anterior/igual, ou valorAquisicao. */
export function sugerirAvaliacao(ativo: AtivoFino, avaliacoes: AvaliacaoFina[], mes: string): number {
  const maisRecente = avaliacoes
    .filter((a) => a.competencia <= mes)
    .sort((a, b) => (a.competencia < b.competencia ? 1 : -1))[0];
  return maisRecente ? maisRecente.valorCentavos : ativo.valorAquisicaoCentavos;
}

/** Patrimônio líquido = soma dos ativos do mês menos a soma dos passivos (faturas em aberto, em módulo). */
export function calcularPatrimonioLiquido(valoresAtivos: number[], valoresPassivos: number[]): number {
  return valoresAtivos.reduce((a, b) => a + b, 0) - valoresPassivos.reduce((a, b) => a + b, 0);
}

/**
 * Compara "saldo confirmado do mês anterior + resultado dos lançamentos do mês corrente" com o
 * saldo calculado ao vivo do mês corrente. null quando não há saldo confirmado do mês anterior
 * pra comparar (primeiro mês da conta no patrimônio).
 */
export function compararConciliacao(
  saldoConfirmadoMesAnterior: number | null,
  resultadoLancamentosDoMes: number,
  saldoCalculadoAoVivo: number,
): number | null {
  if (saldoConfirmadoMesAnterior == null) return null;
  const esperado = saldoConfirmadoMesAnterior + resultadoLancamentosDoMes;
  return saldoCalculadoAoVivo - esperado;
}

/** Saldo inicial + lançamentos da conta até o fim do mês (mesmo critério do saldoTotalContas do dashboard). */
async function saldoCalculado(contaId: string, saldoInicialCentavos: number, mes: string): Promise<number> {
  const fimDoMes = new Date(avancar(mes, 1) + "-01T00:00:00.000Z");
  const agregado = await prisma.lancamento.aggregate({
    where: { contaId, data: { lt: fimDoMes } },
    _sum: { valorCentavos: true },
  });
  return saldoInicialCentavos + (agregado._sum.valorCentavos ?? 0);
}

/**
 * Grava/atualiza SaldoMensalConfirmado do mês corrente com o saldo calculado ao vivo (vira a base de
 * comparação do mês seguinte) e retorna a divergência vs. o que era esperado a partir do mês
 * anterior. Sempre executa, mesmo sem divergência — a confirmação precisa avançar a cada leitura.
 */
async function conciliar(contaId: string, mes: string, saldoCalculadoAoVivo: number): Promise<number | null> {
  const mesAnterior = avancar(mes, -1);
  const [confirmadoAnterior, lancamentosDoMes] = await Promise.all([
    prisma.saldoMensalConfirmado.findUnique({ where: { contaId_competencia: { contaId, competencia: mesAnterior } } }),
    prisma.lancamento.aggregate({ where: { contaId, competencia: mes }, _sum: { valorCentavos: true } }),
  ]);

  const divergencia = compararConciliacao(
    confirmadoAnterior?.saldoCentavos ?? null,
    lancamentosDoMes._sum.valorCentavos ?? 0,
    saldoCalculadoAoVivo,
  );

  await prisma.saldoMensalConfirmado.upsert({
    where: { contaId_competencia: { contaId, competencia: mes } },
    create: { contaId, competencia: mes, saldoCentavos: saldoCalculadoAoVivo },
    update: { saldoCentavos: saldoCalculadoAoVivo },
  });

  return divergencia;
}

export interface ContaComSaldo {
  conta: Awaited<ReturnType<typeof prisma.conta.findMany>>[number];
  saldoCentavos: number;
  divergenciaCentavos: number | null;
  conferida: boolean;
}

export interface GrupoPorTitular {
  titularId: string;
  titularNome: string;
  itens: ContaComSaldo[];
}

export interface ResumoPatrimonio {
  mes: string;
  contasPorTitular: GrupoPorTitular[];
  investimentosPorTitular: GrupoPorTitular[];
  bens: { ativo: Awaited<ReturnType<typeof prisma.ativo.findMany>>[number]; valorCentavos: number }[];
  passivos: (Awaited<ReturnType<typeof resumoFatura>> & { cartaoNome: string })[];
  patrimonioLiquido: number;
}

/** Leitura pura (sem efeito colateral): usada pelo dashboard pra somar saldo em contas, sem conciliar. */
export async function saldoTotalContas(mes: string): Promise<number | null> {
  const contas = await prisma.conta.findMany({ where: { ativa: true, apareceNoPatrimonio: true } });
  if (contas.length === 0) return null;
  let total = 0;
  for (const conta of contas) {
    total += await saldoCalculado(conta.id, conta.saldoInicialCentavos, mes);
  }
  return total;
}

export async function resumoDoMes(mes: string, hoje: string): Promise<ResumoPatrimonio> {
  const [contas, membros, ativos, cartoesAtivos, conferidas] = await Promise.all([
    prisma.conta.findMany({ where: { ativa: true, apareceNoPatrimonio: true } }),
    prisma.membro.findMany(),
    prisma.ativo.findMany({ where: { arquivado: false }, include: { avaliacoes: true, titular: true } }),
    prisma.cartao.findMany({ where: { ativo: true } }),
    prisma.contaConferida.findMany({ where: { competencia: mes } }),
  ]);
  const conferidasSet = new Set(conferidas.map((c) => c.contaId));
  const membroPorId = new Map(membros.map((m) => [m.id, m.nome]));

  const contasComSaldo: ContaComSaldo[] = await Promise.all(
    contas.map(async (conta) => {
      const saldoCentavos = await saldoCalculado(conta.id, conta.saldoInicialCentavos, mes);
      const divergenciaCentavos = await conciliar(conta.id, mes, saldoCentavos);
      return { conta, saldoCentavos, divergenciaCentavos, conferida: conferidasSet.has(conta.id) };
    }),
  );

  function agrupar(lista: ContaComSaldo[]): GrupoPorTitular[] {
    const porTitular = new Map<string, ContaComSaldo[]>();
    for (const item of lista) {
      const atual = porTitular.get(item.conta.titularId) ?? [];
      atual.push(item);
      porTitular.set(item.conta.titularId, atual);
    }
    return Array.from(porTitular.entries()).map(([titularId, itens]) => ({
      titularId,
      titularNome: membroPorId.get(titularId) ?? "—",
      itens,
    }));
  }

  const contasPorTitular = agrupar(contasComSaldo.filter((c) => !TIPOS_INVESTIMENTO.has(c.conta.tipo)));
  const investimentosPorTitular = agrupar(contasComSaldo.filter((c) => TIPOS_INVESTIMENTO.has(c.conta.tipo)));

  const bens = ativos
    .map((ativo) => ({ ativo, valorCentavos: valorParaMes(ativo, ativo.avaliacoes, mes) }))
    .filter((b): b is { ativo: (typeof ativos)[number]; valorCentavos: number } => b.valorCentavos != null);

  const cartaoNomePorId = new Map(cartoesAtivos.map((c) => [c.id, `${c.nome}${c.final4 ? ` •••• ${c.final4}` : ""}`]));
  const resumosFatura = await Promise.all(cartoesAtivos.map((c) => resumoFatura(c.id, mes, hoje)));
  const passivos = resumosFatura
    .filter((r) => r.status !== "PAGA")
    .map((r) => ({ ...r, cartaoNome: cartaoNomePorId.get(r.cartaoId) ?? "—" }));

  const patrimonioLiquido = calcularPatrimonioLiquido(
    [...contasComSaldo.map((c) => c.saldoCentavos), ...bens.map((b) => b.valorCentavos)],
    passivos.map((p) => Math.abs(p.totalCentavos)),
  );

  return { mes, contasPorTitular, investimentosPorTitular, bens, passivos, patrimonioLiquido };
}

/**
 * Se o saldo informado divergir do calculado, cria um lançamento de AJUSTE na diferença; sem
 * diferença não cria lançamento (evita Ajuste de valor zero). Em qualquer caso marca a conta como
 * conferida no mês — informar o saldo real é conferir com o banco, haja ou não diferença.
 */
export async function informarSaldoReal(contaId: string, mes: string, saldoRealCentavos: number): Promise<void> {
  const conta = await prisma.conta.findUniqueOrThrow({ where: { id: contaId } });
  const saldoCalculadoCentavos = await saldoCalculado(contaId, conta.saldoInicialCentavos, mes);
  const diferenca = saldoRealCentavos - saldoCalculadoCentavos;

  if (diferenca !== 0) {
    await prisma.lancamento.create({
      data: {
        data: new Date(`${mes}-01T00:00:00.000Z`),
        competencia: mes,
        descricao: "Ajuste de saldo (Patrimônio)",
        valorCentavos: diferenca,
        tipo: "AJUSTE",
        contaId,
        membroId: conta.titularId,
      },
    });
  }

  await marcarConferida(contaId, mes);
}

export async function marcarConferida(contaId: string, mes: string): Promise<void> {
  const existente = await prisma.contaConferida.findUnique({
    where: { contaId_competencia: { contaId, competencia: mes } },
  });
  if (existente) return;
  await prisma.contaConferida.create({ data: { contaId, competencia: mes } });
}

export async function desmarcarConferida(contaId: string, mes: string): Promise<void> {
  await prisma.contaConferida.deleteMany({ where: { contaId, competencia: mes } });
}
