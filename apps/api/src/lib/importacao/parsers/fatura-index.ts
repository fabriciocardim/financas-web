import { parseFaturaBB } from "./fatura-bb.js";
import { parseFaturaItau } from "./fatura-itau.js";
import { parseFaturaNubank } from "./fatura-nubank.js";
import type { BancoLayout, FaturaParseResult } from "../types.js";

/** Os 3 bancos com fatura em PDF e layout dedicado — a XP (CSV, sem PDF de texto) é tratada
 * separadamente por FaturaParserXP, já que não depende de detecção automática de layout. */
export const PARSERS_FATURA: Partial<Record<BancoLayout, (texto: string) => FaturaParseResult>> = {
  BB: parseFaturaBB,
  ITAU: parseFaturaItau,
  NUBANK: parseFaturaNubank,
};
