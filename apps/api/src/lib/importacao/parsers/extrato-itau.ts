import { parseMoneyToCents } from "../money-parser.js";
import { DATA_COMPLETA_INICIO_REGEX, dataBrParaIso, ehLinhaDeSaldo } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

const VALOR_FINAL_DA_LINHA_REGEX = /(-?\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;

/**
 * Extrato do Itaú: uma transação por linha inteira (dd/mm/aaaa <descrição> <valor>, sinal já no
 * próprio número), sem linhas de continuação. Lista mais recente primeiro no arquivo — o
 * resultado é ordenado por data crescente pra bater com a lista de lançamentos existente.
 */
export function parseExtratoItau(texto: string): ExtratoParseResult {
  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = [];

  for (const linhaBruta of texto.split("\n")) {
    const linha = linhaBruta.trim();
    const dataMatch = DATA_COMPLETA_INICIO_REGEX.exec(linha);
    if (!dataMatch) continue;
    const [, dia, mes, ano] = dataMatch;
    const dataIso = dataBrParaIso(dia, mes, ano);

    const valorMatch = VALOR_FINAL_DA_LINHA_REGEX.exec(linha);
    if (!valorMatch) continue;
    const valor = parseMoneyToCents(valorMatch[1]);
    if (valor == null) continue;

    let descricao = linha;
    if (descricao.startsWith(dataMatch[0])) descricao = descricao.slice(dataMatch[0].length);
    if (descricao.endsWith(valorMatch[0])) descricao = descricao.slice(0, descricao.length - valorMatch[0].length);
    descricao = descricao.trim();

    if (descricao.length === 0 || ehLinhaDeSaldo(descricao)) continue;

    const ordem = (contadorPorDia.get(dataIso) ?? 0) + 1;
    contadorPorDia.set(dataIso, ordem);
    resultado.push({ data: dataIso, descricaoOriginal: descricao, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado.sort((a, b) => a.data.localeCompare(b.data)) };
}
