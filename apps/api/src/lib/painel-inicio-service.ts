/**
 * Painel da Início (specs/040-nova-inicio do app original): fechamento do mês anterior ao atual —
 * durante o mês corrente os números são parciais, porque extratos e faturas só são importados
 * quando o mês fecha. Porta `domain/PainelInicio.kt` + `data/PainelInicioRepository.kt`. Leitura
 * pura: abrir a Início nunca grava nem concilia nada (por isso usa `saldoTotalContas`, não
 * `resumoDoMes` do Patrimônio, que grava a base de conciliação).
 */
import { prisma } from "../prisma.js";
import { avancar, doVencimento, nomeMes } from "./competencia.js";
import { saldoTotalContas } from "./patrimonio-service.js";
import { ehCartaoDeCredito } from "./mapa-categoria-impressa.js";
import { formatCentavosBRL } from "./money.js";

interface LancamentoFino {
  tipo: string;
  valorCentavos: number;
  categoriaId: string | null;
  contaId: string | null;
  cartaoId: string | null;
}

function temReceitaOuDespesa(lancamentos: LancamentoFino[]): boolean {
  return lancamentos.some((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA");
}
function totalReceita(lancamentos: LancamentoFino[]): number {
  return lancamentos.filter((l) => l.tipo === "RECEITA").reduce((a, l) => a + l.valorCentavos, 0);
}
function totalDespesaAbs(lancamentos: { tipo: string; valorCentavos: number }[]): number {
  return Math.abs(lancamentos.filter((l) => l.tipo === "DESPESA").reduce((a, l) => a + l.valorCentavos, 0));
}
function totalPeriodo(lancamentos: LancamentoFino[]): number {
  return lancamentos.filter((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA").reduce((a, l) => a + l.valorCentavos, 0);
}

/** Mês anterior ao atual (dezembro do ano anterior quando hoje é janeiro). */
export function mesDeReferencia(hoje: string): string {
  return avancar(hoje.slice(0, 7), -1);
}

const CENTAVOS_POR_MIL = 100_000;
const CENTAVOS_POR_MILHAO = 100_000_000;
const DECIMO_DE_MIL = 10_000;
const DECIMO_DE_MILHAO = 10_000_000;

function comUmaCasa(decimos: number): string {
  return decimos % 10 === 0 ? String(Math.trunc(decimos / 10)) : `${Math.trunc(decimos / 10)},${decimos % 10}`;
}

/** Valor abreviado para frases ("R$ 3,2 mil", "R$ 1,5 mi"); abaixo de ~R$950 fica exato. */
export function abreviarValor(centavos: number): string {
  const abs = Math.abs(centavos);
  if (abs < CENTAVOS_POR_MIL - DECIMO_DE_MIL / 2) return formatCentavosBRL(abs);
  if (abs < CENTAVOS_POR_MILHAO - DECIMO_DE_MILHAO / 2) {
    return `R$ ${comUmaCasa(Math.trunc((abs + DECIMO_DE_MIL / 2) / DECIMO_DE_MIL))} mil`;
  }
  return `R$ ${comUmaCasa(Math.trunc((abs + DECIMO_DE_MILHAO / 2) / DECIMO_DE_MILHAO))} mi`;
}

export function fraseDeComparacao(rotulo: string, diferencaCentavos: number, mesAnterior: string): string {
  const nomeDoMes = nomeMes(mesAnterior).split(" ")[0].toLowerCase();
  if (diferencaCentavos > 0) return `${rotulo} ${abreviarValor(diferencaCentavos)} a mais que em ${nomeDoMes}`;
  if (diferencaCentavos < 0) return `${rotulo} ${abreviarValor(diferencaCentavos)} a menos que em ${nomeDoMes}`;
  return `${rotulo} igual à de ${nomeDoMes}`;
}

export interface Comparacao {
  mesAnterior: string;
  diferencaReceitaCentavos: number;
  diferencaDespesaCentavos: number;
}
export interface ResultadoDoMes {
  mes: string;
  saldoCentavos: number;
  receitaCentavos: number;
  despesaCentavos: number;
  comparacao: Comparacao | null;
}

function compararMeses(doMes: LancamentoFino[], doMesAnterior: LancamentoFino[], mesAnterior: string): Comparacao | null {
  if (!temReceitaOuDespesa(doMesAnterior)) return null;
  return {
    mesAnterior,
    diferencaReceitaCentavos: totalReceita(doMes) - totalReceita(doMesAnterior),
    diferencaDespesaCentavos: totalDespesaAbs(doMes) - totalDespesaAbs(doMesAnterior),
  };
}

export function montarResultado(
  mes: string,
  doMes: LancamentoFino[],
  doMesAnterior: LancamentoFino[],
): ResultadoDoMes | null {
  if (!temReceitaOuDespesa(doMes)) return null;
  return {
    mes,
    saldoCentavos: totalPeriodo(doMes),
    receitaCentavos: totalReceita(doMes),
    despesaCentavos: totalDespesaAbs(doMes),
    comparacao: compararMeses(doMes, doMesAnterior, avancar(mes, -1)),
  };
}

// --- Checklist de fechamento ---------------------------------------------------------------

export type TipoItem = "FATURA" | "SEM_CATEGORIA" | "SALDO";
export type DestinoChecklist =
  | { tipo: "FATURAS"; cartaoId: string; competencia: string }
  | { tipo: "LANCAMENTOS"; mes: string; somenteSemCategoria: boolean }
  | { tipo: "PATRIMONIO"; mes: string };
export interface ItemChecklist {
  tipo: TipoItem;
  rotulo: string;
  feito: boolean;
  destino: DestinoChecklist;
}
export interface Checklist {
  itens: ItemChecklist[];
  feitas: number;
  total: number;
}

function rotuloSemCategoria(quantidade: number): string {
  if (quantidade === 0) return "Lançamentos categorizados";
  return quantidade === 1 ? "1 lançamento sem categoria" : `${quantidade} lançamentos sem categoria`;
}

export interface CartaoPendente {
  cartaoId: string;
  nome: string;
  competencia: string;
  feito: boolean;
}
export interface ContaPendente {
  contaId: string;
  nome: string;
  feito: boolean;
}
export interface CartaoSemCategoria {
  cartaoId: string;
  nome: string;
  competencia: string;
  quantidade: number;
}

export function montarChecklist(
  mes: string,
  cartoes: CartaoPendente[],
  semCategoria: number | null,
  contas: ContaPendente[],
  cartoesSemCategoria: CartaoSemCategoria[],
): Checklist {
  const itens: ItemChecklist[] = [
    ...cartoes.map((c): ItemChecklist => ({
      tipo: "FATURA",
      rotulo: `Fatura ${c.nome}`,
      feito: c.feito,
      destino: { tipo: "FATURAS", cartaoId: c.cartaoId, competencia: c.competencia },
    })),
    ...(semCategoria != null
      ? [
          {
            tipo: "SEM_CATEGORIA" as const,
            rotulo: rotuloSemCategoria(semCategoria),
            feito: semCategoria === 0,
            destino: { tipo: "LANCAMENTOS" as const, mes, somenteSemCategoria: semCategoria > 0 },
          },
        ]
      : []),
    ...cartoesSemCategoria.map((c): ItemChecklist => ({
      tipo: "SEM_CATEGORIA",
      rotulo: `Fatura ${c.nome}: ${rotuloSemCategoria(c.quantidade)}`,
      feito: false,
      destino: { tipo: "FATURAS", cartaoId: c.cartaoId, competencia: c.competencia },
    })),
    ...contas.map((c): ItemChecklist => ({
      tipo: "SALDO",
      rotulo: `Saldo ${c.nome}`,
      feito: c.feito,
      destino: { tipo: "PATRIMONIO", mes },
    })),
  ];
  return { itens, feitas: itens.filter((i) => i.feito).length, total: itens.length };
}

// --- Previsão do mês atual (orçamento) -----------------------------------------------------

const DIA_ANTES_DOS_SALARIOS = 20;

export interface PrevisaoMes {
  mes: string;
  receitaPrevistaCentavos: number;
  despesaPrevistaCentavos: number;
  faturasImportadasCentavos: number;
  saldoProjetadoCentavos: number | null;
  saldoAteODia20Centavos: number | null;
}

export function montarPrevisao(
  mes: string,
  receitaPrevistaCentavos: number,
  despesaOrcadaSemCartaoCentavos: number,
  cartaoOrcadoCentavos: number,
  faturasImportadasCentavos: number,
  saldoEmContasCentavos: number | null,
): PrevisaoMes | null {
  if (receitaPrevistaCentavos === 0 && despesaOrcadaSemCartaoCentavos === 0 && cartaoOrcadoCentavos === 0) return null;
  const despesaPrevistaCentavos =
    despesaOrcadaSemCartaoCentavos + (faturasImportadasCentavos > 0 ? faturasImportadasCentavos : cartaoOrcadoCentavos);
  return {
    mes,
    receitaPrevistaCentavos,
    despesaPrevistaCentavos,
    faturasImportadasCentavos,
    saldoProjetadoCentavos:
      saldoEmContasCentavos != null ? saldoEmContasCentavos + receitaPrevistaCentavos - despesaPrevistaCentavos : null,
    saldoAteODia20Centavos: saldoEmContasCentavos != null ? saldoEmContasCentavos - despesaPrevistaCentavos : null,
  };
}

// --- Lembrete de backup (015-backup-restore) -----------------------------------------------

const DIAS_PARA_LEMBRAR_BACKUP = 7;

export function deveMostrarLembreteDeBackup(ultimoBackupEm: string | null, hoje: string): boolean {
  if (ultimoBackupEm == null) return true;
  const dataUltimo = new Date(`${ultimoBackupEm.slice(0, 10)}T00:00:00.000Z`).getTime();
  const dataHoje = new Date(`${hoje.slice(0, 10)}T00:00:00.000Z`).getTime();
  const dias = Math.round((dataHoje - dataUltimo) / 86_400_000);
  return dias >= DIAS_PARA_LEMBRAR_BACKUP;
}

// --- Orquestração (leitura) -----------------------------------------------------------------

export interface SaldoEmContas {
  valorCentavos: number;
  atualizadoAte: string | null;
}
export interface PainelInicio {
  mesReferencia: string;
  resultado: ResultadoDoMes | null;
  saldo: SaldoEmContas | null;
  checklist: Checklist;
  previsao: PrevisaoMes | null;
}

async function cartoesPendentes(mesReferencia: string): Promise<CartaoPendente[]> {
  const cartoes = await prisma.cartao.findMany({ where: { ativo: true } });
  return Promise.all(
    cartoes.map(async (c) => {
      const competencia = doVencimento(mesReferencia, c.diaFechamento, c.diaVencimento);
      const [n, semLancamento] = await Promise.all([
        prisma.lancamento.count({ where: { cartaoId: c.id, competencia, tipo: { in: ["DESPESA", "RECEITA"] } } }),
        prisma.cartaoSemLancamento.findUnique({
          where: { cartaoId_competencia: { cartaoId: c.id, competencia } },
        }),
      ]);
      return { cartaoId: c.id, nome: c.nome, competencia, feito: n > 0 || semLancamento != null };
    }),
  );
}

function semCategoria(doMes: LancamentoFino[]): number | null {
  const receitaOuDespesa = doMes.filter((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA");
  if (receitaOuDespesa.length === 0) return null;
  return receitaOuDespesa.filter((l) => l.cartaoId == null && l.categoriaId == null).length;
}

async function cartoesSemCategoria(mes: string, doMes: (LancamentoFino & { id: string })[]): Promise<CartaoSemCategoria[]> {
  const cartoes = await prisma.cartao.findMany();
  const nomePorId = new Map(cartoes.map((c) => [c.id, c.nome]));
  const porCartao = new Map<string, number>();
  for (const l of doMes) {
    if ((l.tipo !== "RECEITA" && l.tipo !== "DESPESA") || l.categoriaId != null || l.cartaoId == null) continue;
    porCartao.set(l.cartaoId, (porCartao.get(l.cartaoId) ?? 0) + 1);
  }
  return Array.from(porCartao.entries())
    .map(([cartaoId, quantidade]) => ({ cartaoId, nome: nomePorId.get(cartaoId) ?? "Cartão", competencia: mes, quantidade }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

async function contasPendentes(mes: string): Promise<ContaPendente[]> {
  const [contas, conferidas] = await Promise.all([
    prisma.conta.findMany({ where: { ativa: true, apareceNoPatrimonio: true } }),
    prisma.contaConferida.findMany({ where: { competencia: mes } }),
  ]);
  const conferidasSet = new Set(conferidas.map((c) => c.contaId));
  return contas
    .filter((c) => c.saldoInicialData.toISOString().slice(0, 7) <= mes)
    .map((c) => ({ contaId: c.id, nome: c.nome, feito: conferidasSet.has(c.id) }));
}

async function saldoEmContasAtual(mesAtual: string): Promise<SaldoEmContas | null> {
  const valorCentavos = await saldoTotalContas(mesAtual);
  if (valorCentavos == null) return null;
  const contas = await prisma.conta.findMany({ where: { ativa: true, apareceNoPatrimonio: true } });
  const ultimo = await prisma.lancamento.aggregate({
    where: { contaId: { in: contas.map((c) => c.id) } },
    _max: { data: true },
  });
  return { valorCentavos, atualizadoAte: ultimo._max.data ? ultimo._max.data.toISOString().slice(0, 10) : null };
}

async function previsao(mes: string, saldoEmContasCentavos: number | null): Promise<PrevisaoMes | null> {
  const [grupos, categorias, previstos, doMes] = await Promise.all([
    prisma.grupo.findMany(),
    prisma.categoria.findMany(),
    prisma.orcamentoItem.findMany({ where: { ano: Number(mes.slice(0, 4)), mes: Number(mes.slice(5, 7)) } }),
    prisma.lancamento.findMany({ where: { competencia: mes, cartaoId: { not: null } }, select: { tipo: true, valorCentavos: true } }),
  ]);
  const tipoDoGrupo = new Map(grupos.map((g) => [g.id, g.tipo]));
  const tipoDaCategoria = new Map(categorias.map((c) => [c.id, tipoDoGrupo.get(c.grupoId)]));
  const categoriaCartaoId = categorias.find((c) => ehCartaoDeCredito(c.nome))?.id ?? null;

  function soma(tipo: string, incluirCartao = true): number {
    return previstos
      .filter((o) => tipoDaCategoria.get(o.categoriaId) === tipo && (incluirCartao || o.categoriaId !== categoriaCartaoId))
      .reduce((a, o) => a + o.valorCentavos, 0);
  }
  const cartaoOrcadoCentavos = previstos.filter((o) => o.categoriaId === categoriaCartaoId).reduce((a, o) => a + o.valorCentavos, 0);
  const faturasImportadasCentavos = totalDespesaAbs(doMes);

  return montarPrevisao(mes, soma("RENDA"), soma("DESPESA", false), cartaoOrcadoCentavos, faturasImportadasCentavos, saldoEmContasCentavos);
}

/** Leitura somente — nunca grava nem concilia. */
export async function montarPainel(hoje: string): Promise<PainelInicio> {
  const mesReferencia = mesDeReferencia(hoje);
  const mesAnterior = avancar(mesReferencia, -1);
  const SELECT = { id: true, tipo: true, valorCentavos: true, categoriaId: true, contaId: true, cartaoId: true } as const;
  const [doMes, doMesAnterior, saldo, cartoes, contas] = await Promise.all([
    prisma.lancamento.findMany({ where: { competencia: mesReferencia }, select: SELECT }),
    prisma.lancamento.findMany({ where: { competencia: mesAnterior }, select: SELECT }),
    saldoEmContasAtual(hoje.slice(0, 7)),
    cartoesPendentes(mesReferencia),
    contasPendentes(mesReferencia),
  ]);

  return {
    mesReferencia,
    resultado: montarResultado(mesReferencia, doMes, doMesAnterior),
    saldo,
    checklist: montarChecklist(mesReferencia, cartoes, semCategoria(doMes), contas, await cartoesSemCategoria(mesReferencia, doMes)),
    previsao: await previsao(hoje.slice(0, 7), saldo?.valorCentavos ?? null),
  };
}
