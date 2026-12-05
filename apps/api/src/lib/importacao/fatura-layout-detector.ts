import type { BancoLayout } from "./types.js";

/**
 * Detecta o layout de FATURA pelo conteúdo do texto extraído (specs/039). Separado do detector de
 * extrato para que um tipo de arquivo nunca seja lido como o outro: só frases específicas da
 * fatura de cada banco, nunca palavras genéricas. Sem nenhum acerto — inclusive texto vazio, que
 * é o PDF de imagem — devolve null.
 */
const MARCADORES: Partial<Record<BancoLayout, string[]>> = {
  BB: ["Lançamentos nesta fatura", "OUROCARD", "Total da Fatura", "Fechamento da próxima fatura"],
  ITAU: ["Total desta fatura", "Lançamentos: compras e saques", "Previsão próx. Fechamento", "Pagamentos efetuados"],
  NUBANK: ["RESUMO DA FATURA ATUAL", "TRANSAÇÕES DE", "EMISSÃO E ENVIO", "Total a pagar"],
};

/** Duas frases específicas bastam; uma só pode ser coincidência (ex.: "Total a pagar" em qualquer documento). */
const MINIMO_DE_ACERTOS = 2;

export function detectarFaturaLayout(texto: string): BancoLayout | null {
  const textoLower = texto.toLowerCase();
  let melhor: BancoLayout | null = null;
  let melhorContagem = 0;
  for (const [banco, frases] of Object.entries(MARCADORES) as [BancoLayout, string[]][]) {
    const contagem = frases.filter((frase) => textoLower.includes(frase.toLowerCase())).length;
    if (contagem >= MINIMO_DE_ACERTOS && contagem > melhorContagem) {
      melhorContagem = contagem;
      melhor = banco;
    }
  }
  return melhor;
}
