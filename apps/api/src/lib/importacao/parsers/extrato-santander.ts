import { parseMoneyToCents } from "../money-parser.js";
import { DATA_SEM_ANO_INICIO_REGEX, dataBrParaIso, ehLinhaDeSaldo } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";
import { MARCADOR_SANTANDER_CONTA, parseExtratoSantanderConta } from "./extrato-santander-conta.js";

const MES_POR_EXTENSO_REGEX =
  /\b(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\/(\d{4})\b/i;
const MESES_POR_EXTENSO: Record<string, string> = {
  janeiro: "01",
  fevereiro: "02",
  março: "03",
  abril: "04",
  maio: "05",
  junho: "06",
  julho: "07",
  agosto: "08",
  setembro: "09",
  outubro: "10",
  novembro: "11",
  dezembro: "12",
};

/** <movimento> + traço colado (sinal, sem espaço) opcional + <saldo> opcional no fim da linha. */
const VALOR_SANTANDER_REGEX = /(\d{1,3}(?:\.\d{3})*,\d{2})(-)?(?:\s+\d{1,3}(?:\.\d{3})*,\d{2})?\s*$/;
const TRACO_ISOLADO_REGEX = /(^|\s)-(\s|$)/g;

/** Só o par exato distingue da mesma frase usada como rótulo de coluna no resumo do extrato. */
const CABECALHO_SECAO_REGEX = /Conta Corrente\s*\n\s*Movimenta[cç][ãa]o/;

/**
 * Extrato consolidado do Santander: documento com várias seções (conta corrente, poupança,
 * CDB/RDB, marketing) — só a seção "Conta Corrente" > "Movimentação" interessa; as outras têm o
 * mesmo formato de tabela e seriam mal interpretadas como conta corrente se não isoladas primeiro.
 * Datas sem ano (dd/mm); o ano vem do cabeçalho da página ("agosto/2026"). Sinal: um traço colado
 * logo após o valor (sem espaço) é negativo; um traço isolado (cercado de espaço) é só o
 * placeholder da coluna "Nº Documento" vazia, não faz parte do valor.
 */
export function parseExtratoSantander(texto: string): ExtratoParseResult {
  // Layout novo ("Extrato de Conta", a partir de out/2026) — mesmo banco, formato diferente.
  if (texto.includes(MARCADOR_SANTANDER_CONTA)) return parseExtratoSantanderConta(texto);

  const mesAnoMatch = MES_POR_EXTENSO_REGEX.exec(texto);
  if (!mesAnoMatch) return { tipo: "falha", motivo: 'Não encontrei o mês/ano do extrato (ex.: "agosto/2026")' };
  const ano = mesAnoMatch[2];
  const mes = MESES_POR_EXTENSO[mesAnoMatch[1].toLowerCase()];
  if (!mes) return { tipo: "falha", motivo: `Mês não reconhecido: ${mesAnoMatch[1]}` };

  // "Conta Corrente" sozinho também aparece como rótulo de coluna no resumo, antes da seção de
  // verdade — só o par exato "Conta Corrente" seguido de "Movimentação" identifica o início da
  // tabela de transações.
  const cabecalhoSecaoMatch = CABECALHO_SECAO_REGEX.exec(texto);
  if (!cabecalhoSecaoMatch) return { tipo: "falha", motivo: 'Seção "Conta Corrente" > "Movimentação" não encontrada' };
  const textoAposInicio = texto.slice(cabecalhoSecaoMatch.index);
  const fimSecaoIdx = textoAposInicio.indexOf("Saldos por Período");
  const fimSecao = fimSecaoIdx < 0 ? textoAposInicio.length : fimSecaoIdx;
  const secao = textoAposInicio.slice(0, fimSecao);

  let diaAtual: string | null = null;
  let bufferDescricao = "";
  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = [];

  for (const linhaBruta of secao.split("\n")) {
    const linhaOriginal = linhaBruta.trim();
    if (linhaOriginal.length === 0) continue;

    const dataMatch = DATA_SEM_ANO_INICIO_REGEX.exec(linhaOriginal);
    let resto: string;
    if (dataMatch) {
      const [, dia, mesLinha] = dataMatch;
      diaAtual = mesLinha === mes ? dataBrParaIso(dia, mesLinha, ano) : diaAtual;
      resto = linhaOriginal.startsWith(dataMatch[0]) ? linhaOriginal.slice(dataMatch[0].length).trim() : linhaOriginal;
    } else {
      resto = linhaOriginal;
    }
    if (resto.length === 0) continue;

    const valorMatch = VALOR_SANTANDER_REGEX.exec(resto);
    if (!valorMatch) {
      bufferDescricao = bufferDescricao.length > 0 ? `${bufferDescricao} ${resto}` : resto;
      continue;
    }

    const textoAntesDoValor = resto.endsWith(valorMatch[0]) ? resto.slice(0, resto.length - valorMatch[0].length).trim() : resto;
    if (textoAntesDoValor.length > 0) {
      bufferDescricao = bufferDescricao.length > 0 ? `${bufferDescricao} ${textoAntesDoValor}` : textoAntesDoValor;
    }
    let descricaoFinal = bufferDescricao.trim();
    bufferDescricao = "";
    // Traço isolado = placeholder da coluna "Nº Documento" vazia, nunca conteúdo real.
    descricaoFinal = descricaoFinal.replace(TRACO_ISOLADO_REGEX, " ").trim().replace(/\s+/g, " ");

    const dia = diaAtual;
    if (dia == null || descricaoFinal.length === 0 || ehLinhaDeSaldo(descricaoFinal)) continue;

    const parsed = parseMoneyToCents(valorMatch[1]);
    if (parsed == null) continue;
    const valorAbs = Math.abs(parsed);
    const negativo = valorMatch[2] === "-";
    const valor = negativo ? -valorAbs : valorAbs;

    const ordem = (contadorPorDia.get(dia) ?? 0) + 1;
    contadorPorDia.set(dia, ordem);
    resultado.push({ data: dia, descricaoOriginal: descricaoFinal, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}
