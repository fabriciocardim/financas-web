import { DATA_COMPLETA_INICIO_REGEX, dataBrParaIso, extrairMoneyCentavos, ehLinhaDeSaldo } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

const VALOR_COM_SINAL_REGEX = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*\(([+-])\)/;
const TOKEN_NUMERICO_PURO_REGEX = /\b\d+\b/g;
const MARCADORES_DE_FIM = ["Informações Adicionais"];

/**
 * Extrato de Conta Corrente do BB: tabela "Dia Lote Documento Histórico Valor", cronológica (mais
 * antiga primeiro), valor com sinal em sufixo "(+)"/"(-)". Cada linha que começa com dd/mm/aaaa
 * inicia um novo bloco de transação; as linhas seguintes até a próxima data são a continuação do
 * histórico (nome do favorecido etc.). Linhas de sweep "BB Rende Fácil"/"Rende Facil" são mantidas
 * como transação própria — não escondem movimentação.
 */
export function parseExtratoBB(texto: string): ExtratoParseResult {
  const todasAsLinhas = texto
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const fimDaTabela = todasAsLinhas.findIndex((linha) => MARCADORES_DE_FIM.some((m) => linha.startsWith(m)));
  const linhas = fimDaTabela >= 0 ? todasAsLinhas.slice(0, fimDaTabela) : todasAsLinhas;

  const blocos = agruparEmBlocos(linhas);
  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = [];

  for (const bloco of blocos) {
    const dataMatch = DATA_COMPLETA_INICIO_REGEX.exec(bloco);
    if (!dataMatch) continue;
    const [, dia, mes, ano] = dataMatch;
    const dataIso = dataBrParaIso(dia, mes, ano);

    const valorMatch = VALOR_COM_SINAL_REGEX.exec(bloco);
    if (!valorMatch) continue;
    const valorAbs = extrairMoneyCentavos(valorMatch[1]);
    if (valorAbs == null) continue;
    const sinal = valorMatch[2];
    const valor = sinal === "-" ? -valorAbs : valorAbs;

    let descricao = bloco.replace(dataMatch[0], "").replace(valorMatch[0], "");
    descricao = descricao.replace(TOKEN_NUMERICO_PURO_REGEX, "");
    descricao = descricao.trim().replace(/\s+/g, " ");

    if (descricao.length === 0 || ehLinhaDeSaldo(descricao)) continue;

    const ordem = (contadorPorDia.get(dataIso) ?? 0) + 1;
    contadorPorDia.set(dataIso, ordem);
    resultado.push({ data: dataIso, descricaoOriginal: descricao, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}

/** Cada bloco = uma linha iniciada por data + todas as linhas seguintes até a próxima data. */
function agruparEmBlocos(linhas: string[]): string[] {
  const blocos: string[] = [];
  for (const linha of linhas) {
    if (DATA_COMPLETA_INICIO_REGEX.test(linha)) {
      blocos.push(linha);
    } else if (blocos.length > 0) {
      blocos[blocos.length - 1] += ` ${linha}`;
    }
  }
  return blocos;
}
