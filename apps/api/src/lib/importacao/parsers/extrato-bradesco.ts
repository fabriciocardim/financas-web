import { DATA_COMPLETA_INICIO_REGEX, dataBrParaIso, extrairMoneyCentavos, ehLinhaDeSaldo } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

/** Fim de um bloco de transação: (docto numérico opcional) + valor + saldo, no fim da linha
 * acumulada — o único jeito confiável de fechar um bloco, já que a data nem sempre está presente
 * (diferente do BB, que fecha por data). */
const FIM_DE_BLOCO_REGEX = /(?:\b(\d+)\s+)?(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;

/** Cabeçalho/rodapé repetido em cada página do PDF do Bradesco Celular — nunca parte de uma
 * transação; filtrado antes do agrupamento em blocos pra nunca vazar pra dentro da descrição da
 * transação seguinte. */
const MARCADORES_DE_RUIDO = ["Bradesco Celular", "Data:", "Nome:", "Extrato de:", "Data Histórico", "Extrato inexistente", "Folha:"];

/**
 * Extrato do app "Bradesco Celular": tabela Data/Histórico/Docto./Crédito/Débito/Saldo. Uma
 * transação ocupa 1 ou 2 linhas (título + detalhe de remetente/destinatário); a data só aparece na
 * primeira transação de cada dia, sendo herdada nas seguintes. Crédito e Débito colapsam pro mesmo
 * texto simples na extração — o valor com sinal de cada transação é calculado como
 * `saldoAtual - saldoAnterior`, nunca por inferência de qual coluna o número veio. A primeira
 * linha do extrato ("saldo de abertura") semeia o saldo anterior sem virar transação; a linha
 * "Total" e páginas sem movimento ("Extrato inexistente") também nunca viram transação.
 */
export function parseExtratoBradesco(texto: string): ExtratoParseResult {
  const linhas = texto
    .split("\n")
    .map((l) => l.trim())
    .filter((linha) => linha.length > 0 && !MARCADORES_DE_RUIDO.some((m) => linha.startsWith(m)));

  const resultado: LinhaExtrato[] = [];
  const contadorPorDia = new Map<string, number>();
  let buffer = "";
  let dataAtual: string | null = null;
  let saldoAnterior: number | null = null;
  let primeiroBloco = true;

  for (const linha of linhas) {
    buffer = buffer.length === 0 ? linha : `${buffer} ${linha}`;

    const textoAcumulado = buffer;
    const fimMatch = FIM_DE_BLOCO_REGEX.exec(textoAcumulado);
    if (!fimMatch) continue;
    let bloco = textoAcumulado;
    buffer = "";

    const dataMatch = DATA_COMPLETA_INICIO_REGEX.exec(bloco);
    if (dataMatch) {
      const [, dia, mes, ano] = dataMatch;
      dataAtual = dataBrParaIso(dia, mes, ano);
      bloco = bloco.startsWith(dataMatch[0]) ? bloco.slice(dataMatch[0].length).trim() : bloco.trim();
    }

    const saldoAtual = extrairMoneyCentavos(fimMatch[3]);
    if (saldoAtual == null) continue;
    const descricao = (bloco.endsWith(fimMatch[0]) ? bloco.slice(0, bloco.length - fimMatch[0].length) : bloco)
      .trim()
      .replace(/\s+/g, " ");

    if (primeiroBloco) {
      // A primeira linha do extrato é sempre o saldo de abertura — semeia saldoAnterior, nunca
      // vira LinhaExtrato.
      primeiroBloco = false;
      saldoAnterior = saldoAtual;
      continue;
    }

    const anterior = saldoAnterior;
    if (anterior == null) continue;
    const valorComSinal = saldoAtual - anterior;
    saldoAnterior = saldoAtual;

    if (descricao.length === 0 || descricao.startsWith("Total") || ehLinhaDeSaldo(descricao)) continue;

    const diaTransacao = dataAtual;
    if (diaTransacao == null) continue;
    const ordem = (contadorPorDia.get(diaTransacao) ?? 0) + 1;
    contadorPorDia.set(diaTransacao, ordem);
    resultado.push({ data: diaTransacao, descricaoOriginal: descricao, valorCentavos: valorComSinal, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}
