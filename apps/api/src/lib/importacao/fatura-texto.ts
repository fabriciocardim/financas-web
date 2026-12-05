import { parseMoneyToCents } from "./money-parser.js";

// U+00A0 (NBSP), U+2007 (figure space), U+202F (narrow no-break space) — o extrator de PDF entrega
// esses em vez de espaço comum, e o Nubank imprime o menos como U+2212 ("−R$ 6,11").
const ESPACOS_ESPECIAIS_REGEX = /[   ]/g;

const MESES: Record<string, string> = {
  JAN: "01",
  FEV: "02",
  MAR: "03",
  ABR: "04",
  MAI: "05",
  JUN: "06",
  JUL: "07",
  AGO: "08",
  SET: "09",
  OUT: "10",
  NOV: "11",
  DEZ: "12",
};

/** NBSP/U+2007/U+202F viram espaço comum e U+2212 vira "-", antes de qualquer regex. */
export function normalizarTextoFatura(texto: string): string {
  return texto.replace(ESPACOS_ESPECIAIS_REGEX, " ").replace(/−/g, "-");
}

/** "R$ 1.234,56", "R$ -1.234,56", "-R$ 6,11" ou "0,05" → centavos; null se não for valor. */
export function valorBr(texto: string): number | null {
  return parseMoneyToCents(texto.trim());
}

/**
 * Linhas sem ano (DD/MM, DD MMM) herdam o ano do fechamento; mês da linha maior que o do
 * fechamento é do ano anterior (fechamento em janeiro com compra de dezembro; parcela antiga).
 */
export function dataComAno(dia: string, mes: string, fechamentoIso: string): string {
  const anoFechamento = Number(fechamentoIso.slice(0, 4));
  const mesFechamento = Number(fechamentoIso.slice(5, 7));
  const mesLinha = Number(mes);
  const ano = mesLinha > mesFechamento ? anoFechamento - 1 : anoFechamento;
  return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

/** "SET" → "09" (Nubank); null se não for um mês abreviado. */
export function mesAbreviado(abreviacao: string): string | null {
  return MESES[abreviacao.toUpperCase()] ?? null;
}
