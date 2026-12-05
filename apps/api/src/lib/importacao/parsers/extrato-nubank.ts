import { parseMoneyToCents } from "../money-parser.js";
import { dataPorExtensoParaIso } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

const DIA_POR_EXTENSO_REGEX = /^(\d{1,2})\s+([A-Z]{3})\s+(\d{4})\b/;
const VALOR_FINAL_DA_LINHA_REGEX = /(-?\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;

/**
 * Extrato da Nubank: agrupado por dia ("14 AGO 2026"), cada dia com um ou dois subtotais ("Total
 * de entradas +852,50" / "Total de saídas -522,50") seguidos das linhas individuais — que, ao
 * contrário do subtotal, NÃO trazem sinal próprio; o sinal de cada linha vem do subtotal mais
 * recente em vigor. A descrição de uma linha pode vir quebrada em várias linhas de texto antes do
 * valor (rótulo + subrótulo); acumula tudo até achar uma linha terminada em valor.
 */
export function parseExtratoNubank(texto: string): ExtratoParseResult {
  let diaAtual: string | null = null;
  let modoEntrada = true;
  let bufferDescricao = "";
  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = [];

  for (const linhaBruta of texto.split("\n")) {
    const linhaOriginal = linhaBruta.trim();
    if (linhaOriginal.length === 0) continue;

    const diaMatch = DIA_POR_EXTENSO_REGEX.exec(linhaOriginal);
    let resto: string;
    if (diaMatch) {
      const [, dia, mesAbrev, ano] = diaMatch;
      diaAtual = dataPorExtensoParaIso(dia, mesAbrev, ano) ?? diaAtual;
      resto = linhaOriginal.startsWith(diaMatch[0]) ? linhaOriginal.slice(diaMatch[0].length).trim() : linhaOriginal;
    } else {
      resto = linhaOriginal;
    }
    if (resto.length === 0) continue;

    if (resto.startsWith("Total de entradas")) {
      modoEntrada = true;
      bufferDescricao = "";
      continue;
    }
    if (resto.startsWith("Total de saídas")) {
      modoEntrada = false;
      bufferDescricao = "";
      continue;
    }

    const valorMatch = VALOR_FINAL_DA_LINHA_REGEX.exec(resto);
    if (!valorMatch) {
      bufferDescricao = bufferDescricao.length > 0 ? `${bufferDescricao} ${resto}` : resto;
      continue;
    }

    const textoAntesDoValor = resto.endsWith(valorMatch[0]) ? resto.slice(0, resto.length - valorMatch[0].length).trim() : resto;
    if (textoAntesDoValor.length > 0) {
      bufferDescricao = bufferDescricao.length > 0 ? `${bufferDescricao} ${textoAntesDoValor}` : textoAntesDoValor;
    }
    const descricaoFinal = bufferDescricao.trim();
    bufferDescricao = "";

    const dia = diaAtual;
    if (dia == null || descricaoFinal.length === 0) continue; // ruído antes de "Movimentações"

    const parsed = parseMoneyToCents(valorMatch[1]);
    if (parsed == null) continue;
    const valorAbs = Math.abs(parsed);
    const valor = modoEntrada ? valorAbs : -valorAbs;

    const ordem = (contadorPorDia.get(dia) ?? 0) + 1;
    contadorPorDia.set(dia, ordem);
    resultado.push({ data: dia, descricaoOriginal: descricaoFinal, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}
