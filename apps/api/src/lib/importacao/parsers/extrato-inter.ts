import { dataBrParaIso, extrairMoneyCentavos } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

/**
 * Cabeçalho de dia: "3 de Setembro de 2026 Saldo do dia: R$ 1.000,00". Aplicado com busca, não
 * ancorado no início: o extrator de PDF cola o cabeçalho de coluna ("Valor Saldo por transação")
 * ao primeiro dia, que chega como "...transação3 de Setembro de 2026 Saldo do dia: ...". O
 * lookbehind impede que um dígito anterior vire parte do dia.
 */
const CABECALHO_DIA_REGEX = /(?<!\d)(\d{1,2}) de ([A-Za-zçÇ]+) de (\d{4})\s+Saldo do dia:/;

/**
 * Fim de uma transação: dois valores com R$ no fim da linha acumulada — o valor da transação (com
 * "-" quando é saída) e o saldo após ela (que pode ser negativo). Só o sinal do primeiro importa.
 */
const FIM_DE_TRANSACAO_REGEX = /(-?)\s*R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s+-?\s*R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}\s*$/;

/** Linha que é só um valor monetário: números soltos do resumo de saldos do cabeçalho. */
const SO_VALOR_REGEX = /^-?\s*R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}$/;

/** Prefixos de linhas de cabeçalho/resumo/coluna que nunca são transação. */
const PREFIXOS_DE_RUIDO = [
  "Solicitado em:",
  "CPF/CNPJ:",
  "Período:",
  "Saldo total",
  "Saldo disponível",
  "Saldo bloqueado",
  "(bloqueado",
  "Valor Saldo por transação",
];

/** O PDF do Inter usa espaço não separável (U+00A0) entre o ano e "Saldo do dia:" (inclui U+2007 e
 * U+202F): normalizados para espaço comum antes de qualquer regex. */
const ESPACOS_ESPECIAIS_REGEX = /[   ]/g;

const RODAPE = "Fale com a gente";
const MAX_LINHAS_ATE_CNPJ = 3;

const MESES: Record<string, string> = {
  janeiro: "01",
  fevereiro: "02",
  marco: "03",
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

/** "3 de Março de 2026 Saldo do dia:" → "2026-03-03"; mês desconhecido → não é cabeçalho. */
function cabecalhoDeDia(linha: string): string | null {
  const match = CABECALHO_DIA_REGEX.exec(linha);
  if (!match) return null;
  const [, dia, nomeMes, ano] = match;
  const mes = MESES[nomeMes.toLowerCase().replace(/ç/g, "c")];
  if (!mes) return null;
  return dataBrParaIso(dia, mes, ano);
}

/**
 * Extrato PDF do Banco Inter: transações agrupadas por dia, cada grupo iniciado por "D de <Mês>
 * de AAAA Saldo do dia: R$ ...": uma linha por transação com a descrição, o valor com sinal
 * explícito (-R$ 1.250,00 saída, R$ 2.100,00 entrada) e o saldo após a transação. O valor sai
 * direto do sinal impresso — diferente do Bradesco, que usa o delta do saldo — e a data é a do
 * cabeçalho do dia. Tudo antes do primeiro cabeçalho de dia (titular, CPF/CNPJ, período, resumo de
 * saldos) e o rodapé são ruído.
 */
export function parseExtratoInter(texto: string): ExtratoParseResult {
  const resultado: LinhaExtrato[] = [];
  const contadorPorDia = new Map<string, number>();
  let buffer = "";
  let dataAtual: string | null = null;
  let linhasAteCnpj = 0;

  for (const bruta of texto.split("\n")) {
    const linha = bruta.replace(ESPACOS_ESPECIAIS_REGEX, " ").trim();
    if (linha.length === 0) continue;

    const dia = cabecalhoDeDia(linha);
    if (dia != null) {
      dataAtual = dia;
      buffer = "";
      linhasAteCnpj = 0;
      continue;
    }
    if (dataAtual == null) continue; // ainda no cabeçalho do documento
    if (linha.startsWith(RODAPE)) break;

    // Cabeçalho de uma página seguinte: a linha do nome do titular não tem prefixo fixo; pula-se
    // até o "CPF/CNPJ:" (no máximo MAX_LINHAS_ATE_CNPJ linhas).
    if (linha.startsWith("Solicitado em:")) {
      buffer = "";
      linhasAteCnpj = MAX_LINHAS_ATE_CNPJ;
      continue;
    }
    if (linhasAteCnpj > 0) {
      linhasAteCnpj = linha.startsWith("CPF/CNPJ:") ? 0 : linhasAteCnpj - 1;
      continue;
    }
    if (PREFIXOS_DE_RUIDO.some((p) => linha.startsWith(p)) || SO_VALOR_REGEX.test(linha)) continue;

    buffer = buffer.length === 0 ? linha : `${buffer} ${linha}`;
    const acumulado = buffer;
    const fim = FIM_DE_TRANSACAO_REGEX.exec(acumulado);
    if (!fim) continue;
    buffer = "";

    const centavos = extrairMoneyCentavos(fim[2]);
    if (centavos == null) continue;
    const descricao = (acumulado.endsWith(fim[0]) ? acumulado.slice(0, acumulado.length - fim[0].length) : acumulado)
      .trim()
      .replace(/\s+/g, " ");
    if (descricao.length === 0) continue;

    const ordem = (contadorPorDia.get(dataAtual) ?? 0) + 1;
    contadorPorDia.set(dataAtual, ordem);
    const valor = fim[1] === "-" ? -centavos : centavos;
    resultado.push({ data: dataAtual, descricaoOriginal: descricao, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}
