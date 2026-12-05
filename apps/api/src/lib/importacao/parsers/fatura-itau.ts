import { dataBrParaIso } from "../parser-utils.js";
import { normalizarTextoFatura, valorBr, dataComAno } from "../fatura-texto.js";
import type { FaturaParseResult, LinhaFatura, LinhaIgnorada } from "../types.js";
import { VALOR_FATURA, naturezaPelaDescricao, numerarOrdemNoDia } from "./fatura-comum.js";

const POSTAGEM_REGEX = /Postagem:\s+(\d{2})\/(\d{2})\/(\d{4})/;
const VENCIMENTO_REGEX = /Vencimento:\s+(\d{2})\/(\d{2})\/(\d{4})/;
const FINAL_REGEX = /Cartão\s+[\dX]{4}\.[\dX]{4}\.[\dX]{4}\.(\d{4})/;
const TOTAL_REGEX = new RegExp(`^Total desta fatura\\s+(${VALOR_FATURA})\\s*$`);

/** "27/06 GOL LINHAS A*M 03/03 416,90" — data, estabelecimento, parcela NN/NN opcional e valor (sem R$). */
const LINHA_REGEX = new RegExp(`^(\\d{2})\\/(\\d{2})\\s+(.+?)(?:\\s+(\\d{2})\\/(\\d{2}))?\\s+(${VALOR_FATURA})\\s*$`);

/** "Repasse de IOF em R$ 75,40" — IOF da compra internacional; sem data, mas faz parte do total da fatura. */
const REPASSE_IOF_REGEX = new RegExp(`^Repasse de IOF em R\\$\\s+(${VALOR_FATURA})\\s*$`);

/** Linha de continuação da compra: categoria impressa em minúsculas e a cidade, separadas por 2+ espaços. */
const CATEGORIA_REGEX = /^([a-zà-ú]+)\s{2,}\S/;

type Secao = "FORA" | "PAGAMENTOS" | "COMPRAS" | "SERVICOS" | "FUTURAS";

/** Cabeçalho de seção; null se a linha não muda de seção. Limites e encargos simulados encerram a leitura. */
function secaoDe(linha: string): Secao | null {
  if (linha === "Pagamentos efetuados") return "PAGAMENTOS";
  if (linha.startsWith("Lançamentos: compras e saques")) return "COMPRAS";
  if (linha.startsWith("Lançamentos: produtos e serviços")) return "SERVICOS";
  if (linha.startsWith("Compras parceladas - próximas faturas")) return "FUTURAS";
  if (linha.startsWith("Limites de crédito") || linha.startsWith("Encargos cobrados nesta fatura")) return "FORA";
  return null;
}

function parcelaDe(n: string, total: string): [number, number] | null {
  if (n.length === 0 || total.length === 0) return null;
  const numero = Number(n);
  const totalParcelas = Number(total);
  return numero >= 1 && numero <= totalParcelas ? [numero, totalParcelas] : null;
}

/**
 * Fatura do Itaú. O extrator de PDF entrega uma seção depois da outra (sem misturar as duas
 * colunas): "Pagamentos efetuados" (ignorada), "Lançamentos: compras e saques", "Lançamentos:
 * produtos e serviços" (cobranças do banco → encargo), "Repasse de IOF" das compras
 * internacionais (encargo, sem data), "Total dos lançamentos atuais" e "Compras parceladas -
 * próximas faturas" (ignorada: parcelas futuras). Cada compra tem, na linha seguinte, a categoria
 * impressa e a cidade. O fechamento é a data de "Postagem".
 */
export function parseFaturaItau(texto: string): FaturaParseResult {
  const linhasDoTexto = normalizarTextoFatura(texto)
    .split("\n")
    .map((l) => l.trim());
  const corrido = linhasDoTexto.join("\n");

  const postagemMatch = POSTAGEM_REGEX.exec(corrido);
  if (!postagemMatch) return { tipo: "falha", motivo: "Não encontrei a data de fechamento da fatura do Itaú." };
  const fechamento = dataBrParaIso(postagemMatch[1], postagemMatch[2], postagemMatch[3]);

  const vencimentoMatch = VENCIMENTO_REGEX.exec(corrido);
  if (!vencimentoMatch) return { tipo: "falha", motivo: "Não encontrei a data de vencimento da fatura do Itaú." };
  const vencimento = dataBrParaIso(vencimentoMatch[1], vencimentoMatch[2], vencimentoMatch[3]);

  const finalMatch = FINAL_REGEX.exec(corrido);
  const final = finalMatch ? finalMatch[1] : null;

  let totalImpresso: number | null = null;
  for (const l of linhasDoTexto) {
    const m = TOTAL_REGEX.exec(l);
    if (m) {
      totalImpresso = valorBr(m[1]);
      break;
    }
  }

  const linhas: LinhaFatura[] = [];
  const ignoradas: LinhaIgnorada[] = [];
  let secao: Secao = "FORA";
  let ultima: number | null = null;

  for (const linha of linhasDoTexto) {
    const nova = secaoDe(linha);
    if (nova != null) {
      secao = nova;
      ultima = null;
      continue;
    }
    if (secao === "FORA") continue;

    const iofMatch = REPASSE_IOF_REGEX.exec(linha);
    if (iofMatch) {
      const iof = valorBr(iofMatch[1]);
      if (iof != null) {
        linhas.push({
          data: fechamento,
          descricaoOriginal: "Repasse de IOF",
          valorCentavos: iof,
          natureza: "ENCARGO",
          parcelaNumero: null,
          parcelaTotal: null,
          categoriaImpressa: null,
          ordemNoDia: 0,
        });
        ultima = null;
        continue;
      }
    }

    const m = LINHA_REGEX.exec(linha);
    if (!m) {
      // Continuação da compra anterior: categoria impressa + cidade.
      const categoriaMatch = CATEGORIA_REGEX.exec(linha);
      const categoria = categoriaMatch ? categoriaMatch[1] : null;
      const i = ultima;
      if (categoria != null && i != null && linhas[i].categoriaImpressa == null) {
        linhas[i] = { ...linhas[i], categoriaImpressa: categoria };
      }
      continue;
    }
    const valor = valorBr(m[6]);
    if (valor == null) continue;
    const descricao = m[3];
    if (secao === "PAGAMENTOS") {
      ignoradas.push({ descricao, valorCentavos: valor, motivo: "PAGAMENTO_ANTERIOR" });
    } else if (secao === "FUTURAS") {
      ignoradas.push({ descricao, valorCentavos: valor, motivo: "PARCELA_FUTURA" });
    } else {
      const parcela = parcelaDe(m[4] ?? "", m[5] ?? "");
      const natureza = secao === "SERVICOS" && valor >= 0 ? "ENCARGO" : naturezaPelaDescricao(descricao, valor);
      linhas.push({
        data: dataComAno(m[1], m[2], fechamento),
        descricaoOriginal: descricao,
        valorCentavos: valor,
        natureza,
        parcelaNumero: parcela ? parcela[0] : null,
        parcelaTotal: parcela ? parcela[1] : null,
        categoriaImpressa: null,
        ordemNoDia: 0,
      });
      ultima = linhas.length - 1;
    }
  }

  if (!linhasDoTexto.some((l) => l.startsWith("Lançamentos: compras e saques"))) {
    return { tipo: "falha", motivo: "Não encontrei a lista de lançamentos da fatura do Itaú." };
  }
  return {
    tipo: "sucesso",
    fatura: {
      layout: "ITAU",
      fechamento,
      vencimento,
      totalImpressoCentavos: totalImpresso,
      finalCartao: final,
      linhas: numerarOrdemNoDia(linhas),
      ignoradas,
    },
  };
}
