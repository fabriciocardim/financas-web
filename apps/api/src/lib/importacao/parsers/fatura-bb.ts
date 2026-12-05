import { extrairParcela } from "../agrupador-parcelas.js";
import { dataBrParaIso } from "../parser-utils.js";
import { normalizarTextoFatura, valorBr, dataComAno } from "../fatura-texto.js";
import type { FaturaParseResult, LinhaFatura, LinhaIgnorada } from "../types.js";
import { VALOR_FATURA, naturezaPelaDescricao, numerarOrdemNoDia } from "./fatura-comum.js";

const FECHAMENTO_REGEX = /Fatura fechada em (\d{2})\/(\d{2})\/(\d{4})/;
const DATA_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FINAL_REGEX = /\bFinal (\d{4})\b/;
const TOTAL_REGEX = new RegExp(`^Total da Fatura\\s+(${VALOR_FATURA})\\s*$`);

/** "11/09 PGTO. COBRANCA 0000 000000000 000 BR R$ -500,00" — data, descrição, país (2 letras) e valor. */
const LINHA_REGEX = new RegExp(`^(\\d{2})\\/(\\d{2})\\s+(.+?)\\s+([A-Z]{2})\\s+(${VALOR_FATURA})\\s*$`);

const PAGAMENTO_REGEX = /\b(PGTO|PAGAMENTO|PAG\.)\b/i;
const SALDO_ANTERIOR_REGEX = /^SALDO FATURA ANTERIOR/i;
const SUBTITULOS_QUE_NAO_SAO_CATEGORIA = new Set(["pagamentos/créditos", "compras parceladas", "outros lançamentos"]);

function valorFinalDaLinha(linha: string): number | null {
  const m = new RegExp(`(${VALOR_FATURA})\\s*$`).exec(linha);
  return m ? valorBr(m[1]) : null;
}

/** Subtítulo de categoria (ex.: "Restaurantes"): linha curta, sem valor; rodapés/cabeçalhos não mudam a categoria. */
function subtituloOuNulo(linha: string, atual: string | null): string | null {
  if (linha.trim().length === 0 || linha.startsWith("Página") || linha.startsWith("Data") || linha.includes("R$") || linha.includes("(Cartão")) {
    return atual;
  }
  if (linha.length > 40) return atual;
  return SUBTITULOS_QUE_NAO_SAO_CATEGORIA.has(linha.toLowerCase()) ? null : linha;
}

/** O vencimento é a data (DD/MM/AAAA) na linha logo depois de "Vencimento". */
function vencimentoDe(linhas: string[]): string | null {
  const i = linhas.findIndex((l) => l === "Vencimento");
  if (i < 0 || i + 1 >= linhas.length) return null;
  const m = DATA_REGEX.exec(linhas[i + 1]);
  if (!m) return null;
  return dataBrParaIso(m[1], m[2], m[3]);
}

/**
 * Fatura do Banco do Brasil (Ourocard). Cabeçalho: "Fatura fechada em", "Vencimento" (a data vem
 * na linha seguinte) e "Final NNNN"; corpo: depois de "Lançamentos nesta fatura", linhas
 * "DD/MM descrição país valor" agrupadas por subtítulos de categoria impressa, com "Página n/N" no
 * meio; termina em "Total da Fatura". O saldo anterior e o pagamento anterior (PGTO) não viram
 * lançamento.
 */
export function parseFaturaBB(texto: string): FaturaParseResult {
  const linhasDoTexto = normalizarTextoFatura(texto)
    .split("\n")
    .map((l) => l.trim());

  const textoJunto = linhasDoTexto.join("\n");
  const fechamentoMatch = FECHAMENTO_REGEX.exec(textoJunto);
  if (!fechamentoMatch) return { tipo: "falha", motivo: "Não encontrei a data de fechamento da fatura do Banco do Brasil." };
  const fechamento = dataBrParaIso(fechamentoMatch[1], fechamentoMatch[2], fechamentoMatch[3]);

  const vencimento = vencimentoDe(linhasDoTexto);
  if (!vencimento) return { tipo: "falha", motivo: "Não encontrei a data de vencimento da fatura do Banco do Brasil." };

  let final: string | null = null;
  for (const l of linhasDoTexto) {
    const m = FINAL_REGEX.exec(l);
    if (m) {
      final = m[1];
      break;
    }
  }
  let totalImpresso: number | null = null;
  for (const l of linhasDoTexto) {
    const m = TOTAL_REGEX.exec(l);
    if (m) {
      totalImpresso = valorBr(m[1]);
      break;
    }
  }

  const inicio = linhasDoTexto.findIndex((l) => l.startsWith("Lançamentos nesta fatura"));
  if (inicio < 0) return { tipo: "falha", motivo: "Não encontrei a lista de lançamentos da fatura do Banco do Brasil." };
  const fimIdx = linhasDoTexto.findIndex((l) => TOTAL_REGEX.test(l));
  const fim = fimIdx < 0 ? linhasDoTexto.length : fimIdx;

  const linhas: LinhaFatura[] = [];
  const ignoradas: LinhaIgnorada[] = [];
  let categoriaImpressa: string | null = null;

  for (const linha of linhasDoTexto.slice(inicio + 1, fim)) {
    if (SALDO_ANTERIOR_REGEX.test(linha)) {
      const descricao = linha.includes(" BR R$") ? linha.slice(0, linha.indexOf(" BR R$")).trim() : linha;
      ignoradas.push({ descricao, valorCentavos: valorFinalDaLinha(linha), motivo: "SALDO_ANTERIOR" });
      continue;
    }
    const m = LINHA_REGEX.exec(linha);
    if (!m) {
      categoriaImpressa = subtituloOuNulo(linha, categoriaImpressa);
      continue;
    }
    const valor = valorBr(m[5]);
    if (valor == null) continue;
    const descricao = m[3].replace(/\s{2,}/g, " ");
    if (valor < 0 && PAGAMENTO_REGEX.test(descricao)) {
      ignoradas.push({ descricao, valorCentavos: valor, motivo: "PAGAMENTO_ANTERIOR" });
      continue;
    }
    const parcela = extrairParcela(descricao);
    linhas.push({
      data: dataComAno(m[1], m[2], fechamento),
      descricaoOriginal: descricao,
      valorCentavos: valor,
      natureza: naturezaPelaDescricao(descricao, valor),
      parcelaNumero: parcela.numero,
      parcelaTotal: parcela.total,
      categoriaImpressa,
      ordemNoDia: 0,
    });
  }

  // Fatura reconhecida mas sem compras (só encargos ou zerada) segue: a pré-visualização mostra a conferência.
  return {
    tipo: "sucesso",
    fatura: {
      layout: "BB",
      fechamento,
      vencimento,
      totalImpressoCentavos: totalImpresso,
      finalCartao: final,
      linhas: numerarOrdemNoDia(linhas),
      ignoradas,
    },
  };
}
