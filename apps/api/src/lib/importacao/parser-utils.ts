import { parseMoneyToCents } from "./money-parser.js";

/** Padrão brasileiro de valor monetário sem sinal: milhar "." e decimal "," (ex.: "20.343,50"). */
export const MONEY_REGEX = /\d{1,3}(?:\.\d{3})*,\d{2}/;

/** `dd/mm/aaaa` no início da linha — marca o começo de um bloco de transação (BB/Itaú). */
export const DATA_COMPLETA_INICIO_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})\b/;

/** `dd/mm` sem ano (Santander) — o ano vem do cabeçalho da página. */
export const DATA_SEM_ANO_INICIO_REGEX = /^(\d{2})\/(\d{2})\b/;

const MESES_PT: Record<string, string> = {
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

export function dataBrParaIso(dia: string, mes: string, ano: string): string {
  return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

/** "14 AGO 2026" → "2026-08-14" (Nubank). */
export function dataPorExtensoParaIso(dia: string, mesAbreviado: string, ano: string): string | null {
  const mes = MESES_PT[mesAbreviado.toUpperCase()];
  if (!mes) return null;
  return `${ano}-${mes}-${dia.padStart(2, "0")}`;
}

/** Extrai o primeiro valor monetário (sem sinal, em centavos) de um texto, ou null se não achar. */
export function extrairMoneyCentavos(texto: string): number | null {
  const match = MONEY_REGEX.exec(texto);
  if (!match) return null;
  return parseMoneyToCents(match[0]);
}

/** Uma linha "de saldo" (marcador de saldo acumulado, não transação real) em qualquer layout:
 * "Saldo Anterior", "Saldo do dia", "S A L D O", "SALDO DO DIA", "SALDO EM ..." */
export function ehLinhaDeSaldo(descricao: string): boolean {
  const semEspacos = descricao.toUpperCase().replace(/\s+/g, "");
  return semEspacos.startsWith("SALDO");
}
