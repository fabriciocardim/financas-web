import { parseExtratoBB } from "./extrato-bb.js";
import { parseExtratoItau } from "./extrato-itau.js";
import { parseExtratoNubank } from "./extrato-nubank.js";
import { parseExtratoSantander } from "./extrato-santander.js";
import { parseExtratoBradesco } from "./extrato-bradesco.js";
import { parseExtratoInter } from "./extrato-inter.js";
import type { BancoLayout, ExtratoParseResult } from "../types.js";

/** Um parser por banco com layout dedicado (o CSV genérico é tratado separadamente, já que depende
 * de um mapeamento de colunas em vez de detecção automática). */
export const PARSERS_EXTRATO: Partial<Record<BancoLayout, (texto: string) => ExtratoParseResult>> = {
  BB: parseExtratoBB,
  ITAU: parseExtratoItau,
  NUBANK: parseExtratoNubank,
  SANTANDER: parseExtratoSantander,
  BRADESCO: parseExtratoBradesco,
  INTER: parseExtratoInter,
};
