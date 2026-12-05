import { dataBrParaIso, extrairMoneyCentavos } from "../parser-utils.js";
import type { ExtratoParseResult, LinhaExtrato } from "../types.js";

/** Início da tabela de transações — também o marcador que distingue este layout do consolidado. */
export const MARCADOR_SANTANDER_CONTA = "DETALHE DOS MOVIMENTOS";

/** Data completa sozinha na linha: abre uma transação. */
const DATA_DA_TRANSACAO_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** `valor saldo`: o valor com sinal impresso (-R$ 600,00 saída) e o saldo após a transação. */
const VALOR_E_SALDO_REGEX = /^(-?)\s*R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s+-?\s*R\$\s*-?\s*\d{1,3}(?:\.\d{3})*,\d{2}$/;

/** Separador de dia (Quinta, 15 de outubro de 2026) e número de página (1/2): fecham a transação. */
const CABECALHO_DE_DIA_REGEX = /^[\p{L}-]+, \d{1,2} de \p{L}+ de \d{4}$/u;
const NUMERO_DE_PAGINA_REGEX = /^\d+\/\d+$/;

/** Cabeçalho do documento, repetido no topo de cada página. */
const PREFIXOS_DE_CABECALHO = [
  "EXTRATO DE CONTA",
  "Agência:",
  "Período:",
  "Titular:",
  MARCADOR_SANTANDER_CONTA,
  "Data Descrição Valor Saldo",
];

/** Espaço não separável (resumo) e espaço fino (período) da amostra real, além do U+2007/U+202F. */
const ESPACOS_ESPECIAIS_REGEX = /[   ]/g;

interface TransacaoEmAndamento {
  data: string;
  descricao: string;
  centavos: number | null;
}

/**
 * "Extrato de Conta" do Santander (layout novo, a partir de out/2026), que substituiu o extrato
 * consolidado no app/internet banking. Cada transação é aberta pela data completa sozinha na
 * linha; depois vêm o tipo (Pix enviado), a linha "valor saldo" com o sinal impresso e o
 * favorecido. A descrição é tipo + favorecido. Os dias vêm do mais recente ao mais antigo,
 * separados por "Quinta, 15 de outubro de 2026"; a saída volta para a ordem cronológica. O resumo
 * do topo (saldo inicial, entradas, saídas, saldo final) fica antes do marcador e é ignorado.
 */
export function parseExtratoSantanderConta(texto: string): ExtratoParseResult {
  const normalizado = texto.replace(ESPACOS_ESPECIAIS_REGEX, " ");
  const inicio = normalizado.indexOf(MARCADOR_SANTANDER_CONTA);
  if (inicio < 0) return { tipo: "falha", motivo: `Tabela "${MARCADOR_SANTANDER_CONTA}" não encontrada` };

  const transacoes: TransacaoEmAndamento[] = [];
  let atual: TransacaoEmAndamento | null = null;

  for (const bruta of normalizado.slice(inicio).split("\n")) {
    const linha = bruta.trim();
    if (linha.length === 0) continue;

    const data = DATA_DA_TRANSACAO_REGEX.exec(linha);
    if (data) {
      const [, dia, mes, ano] = data;
      atual = { data: dataBrParaIso(dia, mes, ano), descricao: "", centavos: null };
      transacoes.push(atual);
      continue;
    }
    // Separador de dia, rodapé ou cabeçalho de página: o que vier até a próxima data não é
    // descrição da transação anterior.
    if (
      CABECALHO_DE_DIA_REGEX.test(linha) ||
      NUMERO_DE_PAGINA_REGEX.test(linha) ||
      PREFIXOS_DE_CABECALHO.some((p) => linha.startsWith(p))
    ) {
      atual = null;
      continue;
    }
    const transacao = atual;
    if (!transacao) continue;

    const valor = VALOR_E_SALDO_REGEX.exec(linha);
    if (valor && transacao.centavos == null) {
      const centavos = extrairMoneyCentavos(valor[2]);
      if (centavos == null) continue;
      transacao.centavos = valor[1] === "-" ? -centavos : centavos;
      continue;
    }
    transacao.descricao = transacao.descricao.length > 0 ? `${transacao.descricao} ${linha}` : linha;
  }

  // Linha sem valor seria lançamento perdido sem aviso — melhor recusar o arquivo.
  const incompleta = transacoes.find((t) => t.centavos == null || t.descricao.trim().length === 0);
  if (incompleta) {
    return { tipo: "falha", motivo: `Transação de ${incompleta.data} sem valor ou descrição` };
  }

  const cronologicas =
    transacoes.length > 1 && transacoes[0].data > transacoes[transacoes.length - 1].data ? [...transacoes].reverse() : transacoes;

  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = cronologicas.map((t) => {
    const ordem = (contadorPorDia.get(t.data) ?? 0) + 1;
    contadorPorDia.set(t.data, ordem);
    const descricao = t.descricao.replace(/\s+/g, " ");
    return { data: t.data, descricaoOriginal: descricao, valorCentavos: t.centavos as number, ordemNoDia: ordem };
  });
  return { tipo: "sucesso", linhas: resultado };
}
