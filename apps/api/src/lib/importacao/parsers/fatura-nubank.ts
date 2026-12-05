import { extrairParcela } from "../agrupador-parcelas.js";
import { normalizarTextoFatura, valorBr, dataComAno, mesAbreviado } from "../fatura-texto.js";
import type { FaturaParseResult, LinhaFatura, LinhaIgnorada, NaturezaLinhaFatura } from "../types.js";
import { VALOR_FATURA, naturezaPelaDescricao, numerarOrdemNoDia } from "./fatura-comum.js";

const MES = `(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)`;
const VENCIMENTO_REGEX = new RegExp(`^FATURA (\\d{2}) ${MES} (\\d{4})\\b`);
const PERIODO_REGEX = new RegExp(`^Período vigente:\\s+\\d{2} ${MES} a (\\d{2}) ${MES}`);
const TRANSACOES_REGEX = new RegExp(`^TRANSAÇÕES DE \\d{2} ${MES} A (\\d{2}) ${MES}`);
const TOTAL_A_PAGAR_REGEX = new RegExp(`^Total a pagar\\s+(${VALOR_FATURA})\\s*$`);
const FATURA_ANTERIOR_REGEX = new RegExp(`^Fatura anterior\\s+(${VALOR_FATURA})\\s*$`);
const PAGAMENTO_RECEBIDO_REGEX = new RegExp(`^Pagamento recebido\\s+(${VALOR_FATURA})\\s*$`);

/** "01 SET •••• 4020 Amazon - Parcela 6/6 R$ 58,26" (valor na própria linha) ou sem valor (vem numa linha seguinte). */
const LINHA_REGEX = new RegExp(`^(\\d{2}) ${MES}\\s+(.*)$`);
const FINAL_NO_INICIO_REGEX = /^[•·*]{2,}\s*\d{4}\s+/;
const VALOR_NO_FIM_REGEX = new RegExp(`\\s+(${VALOR_FATURA})\\s*$`);
const SO_VALOR_REGEX = new RegExp(`^(${VALOR_FATURA})\\s*$`);
const PAGAMENTO_REGEX = /^Pagamento (em|recebido)\b/i;
const SECAO_FINANCIAMENTOS_REGEX = /^Pagamentos e Financiamentos\b/;
const FIM_DAS_TRANSACOES = "Em cumprimento à regulação";

interface Pendente {
  dia: string;
  mes: string;
  descricao: string;
  financiamento: boolean;
}

/** "Total a pagar" menos o resto da fatura anterior não pago ("Fatura anterior" + "Pagamento recebido", negativo). */
function totalConferido(linhas: string[]): number | null {
  let total: number | null = null;
  for (const l of linhas) {
    const m = TOTAL_A_PAGAR_REGEX.exec(l);
    if (m) {
      total = valorBr(m[1]);
      break;
    }
  }
  if (total == null) return null;
  let anterior = 0;
  for (const l of linhas) {
    const m = FATURA_ANTERIOR_REGEX.exec(l);
    if (m) {
      anterior = valorBr(m[1]) ?? 0;
      break;
    }
  }
  let pagamento = 0;
  for (const l of linhas) {
    const m = PAGAMENTO_RECEBIDO_REGEX.exec(l);
    if (m) {
      pagamento = valorBr(m[1]) ?? 0;
      break;
    }
  }
  return total - (anterior + pagamento);
}

/**
 * Fatura do Nubank. Cabeçalho: "FATURA DD MMM AAAA" (vencimento) e "Período vigente" (o fim é o
 * fechamento; o ano do fechamento é o do vencimento, menos 1 se o mês do fechamento é maior —
 * fecha em dezembro, vence em janeiro). Transações: "TRANSAÇÕES DE … A …"; cada linha é
 * "DD MMM [•••• NNNN] descrição valor", mas o valor pode estar numa linha seguinte (compra em
 * moeda estrangeira, financiamento com texto de juros). O menos vem como U+2212 (normalizado).
 * "Pagamento em/recebido" é o pagamento da fatura anterior (ignorado); itens de "Pagamentos e
 * Financiamentos" e "IOF de …" são encargo. O total conferido é "Total a pagar" menos o saldo da
 * fatura anterior que não foi pago.
 */
export function parseFaturaNubank(texto: string): FaturaParseResult {
  const linhasDoTexto = normalizarTextoFatura(texto)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let vencimentoM: RegExpExecArray | null = null;
  for (const l of linhasDoTexto) {
    const m = VENCIMENTO_REGEX.exec(l);
    if (m) {
      vencimentoM = m;
      break;
    }
  }
  if (!vencimentoM) return { tipo: "falha", motivo: "Não encontrei a data de vencimento da fatura do Nubank." };
  const anoVencimento = Number(vencimentoM[3]);
  const mesVencimento = mesAbreviado(vencimentoM[2])!;
  const vencimento = `${anoVencimento}-${mesVencimento}-${vencimentoM[1]}`;

  let diaFech: string | null = null;
  let mesFechAbrev: string | null = null;
  for (const l of linhasDoTexto) {
    const m = PERIODO_REGEX.exec(l);
    if (m) {
      diaFech = m[2];
      mesFechAbrev = m[3];
      break;
    }
  }
  if (diaFech == null) {
    for (const l of linhasDoTexto) {
      const m = TRANSACOES_REGEX.exec(l);
      if (m) {
        diaFech = m[2];
        mesFechAbrev = m[3];
        break;
      }
    }
  }
  if (diaFech == null || mesFechAbrev == null) return { tipo: "falha", motivo: "Não encontrei o período da fatura do Nubank." };
  const mesFech = mesAbreviado(mesFechAbrev)!;
  const anoFech = Number(mesFech) > Number(mesVencimento) ? anoVencimento - 1 : anoVencimento;
  const fechamento = `${anoFech}-${mesFech}-${diaFech}`;

  const totalImpresso = totalConferido(linhasDoTexto);

  const inicio = linhasDoTexto.findIndex((l) => TRANSACOES_REGEX.test(l));
  if (inicio < 0) return { tipo: "falha", motivo: "Não encontrei a lista de transações da fatura do Nubank." };
  const fimIdx = linhasDoTexto.findIndex((l) => l.startsWith(FIM_DAS_TRANSACOES));
  const fim = fimIdx < 0 ? linhasDoTexto.length : fimIdx;

  const linhas: LinhaFatura[] = [];
  const ignoradas: LinhaIgnorada[] = [];
  let financiamento = false;
  let pendente: Pendente | null = null;

  function fechar(p: Pendente, valor: number) {
    const descricao = p.descricao;
    if (PAGAMENTO_REGEX.test(descricao)) {
      ignoradas.push({ descricao, valorCentavos: valor, motivo: "PAGAMENTO_ANTERIOR" });
      return;
    }
    const parcela = extrairParcela(descricao);
    let natureza: NaturezaLinhaFatura;
    if (valor < 0) natureza = "CREDITO";
    else if (p.financiamento || descricao.startsWith("IOF")) natureza = "ENCARGO";
    else natureza = naturezaPelaDescricao(descricao, valor);
    linhas.push({
      data: dataComAno(p.dia, mesAbreviado(p.mes)!, fechamento),
      descricaoOriginal: descricao,
      valorCentavos: valor,
      natureza,
      parcelaNumero: parcela.numero,
      parcelaTotal: parcela.total,
      categoriaImpressa: null,
      ordemNoDia: 0,
    });
  }

  for (const linha of linhasDoTexto.slice(inicio + 1, fim)) {
    if (SECAO_FINANCIAMENTOS_REGEX.test(linha)) {
      financiamento = true;
      pendente = null;
      continue;
    }
    const m = LINHA_REGEX.exec(linha);
    if (m) {
      pendente = null;
      const resto = m[3].replace(FINAL_NO_INICIO_REGEX, "");
      const valorNaLinha = VALOR_NO_FIM_REGEX.exec(resto);
      const descricaoPendente = valorNaLinha ? (resto.slice(0, valorNaLinha.index) + resto.slice(valorNaLinha.index + valorNaLinha[0].length)).trim() : resto.trim();
      const p: Pendente = { dia: m[1], mes: m[2], descricao: descricaoPendente, financiamento };
      const valor = valorNaLinha ? valorBr(valorNaLinha[1]) : null;
      if (valor != null) fechar(p, valor);
      else pendente = p;
      continue;
    }
    // Linha seguinte que traz só o valor do lançamento pendente (conversão de moeda, texto de financiamento).
    const p = pendente;
    if (p != null) {
      const soValorMatch = SO_VALOR_REGEX.exec(linha);
      const valor = soValorMatch ? valorBr(soValorMatch[1]) : null;
      if (valor != null) {
        fechar(p, valor);
        pendente = null;
      }
    }
  }

  // Fatura reconhecida mas sem compras (só encargos ou zerada) segue: a pré-visualização mostra a conferência.
  return {
    tipo: "sucesso",
    fatura: {
      layout: "NUBANK",
      fechamento,
      vencimento,
      totalImpressoCentavos: totalImpresso,
      finalCartao: null,
      linhas: numerarOrdemNoDia(linhas),
      ignoradas,
    },
  };
}
