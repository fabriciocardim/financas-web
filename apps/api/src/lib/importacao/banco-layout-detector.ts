import type { BancoLayout } from "./types.js";

/**
 * Detecta o layout pelo conteúdo do texto extraído — não pelo campo livre de instituição. Cada
 * banco tem uma lista de frases bem específicas do próprio extrato (não palavras genéricas como
 * "banco" ou "saldo", que colidiriam entre bancos). Contagem de acertos por banco decide o
 * layout; sem nenhum acerto, layout desconhecido (null).
 */
const MARCADORES: Partial<Record<BancoLayout, string[]>> = {
  BB: ["BB Rende", "Rende Facil", "Extrato de Conta Corrente", "Cobrança de I.O.F."],
  ITAU: ["SALDO DO DIA", "extrato conta / lançamentos", "saldo em conta", "Limite da Conta"],
  NUBANK: ["Nu Pagamentos", "Nu Financeira", "Movimentações", "Valor adicionado na conta por"],
  // As duas últimas são do "Extrato de Conta" (layout novo), que não traz o nome do banco em
  // texto — só no logotipo.
  SANTANDER: [
    "EXTRATO CONSOLIDADO INTELIGENTE",
    "Santander Select",
    "REMUNERACAO APLICACAO AUTOMATICA",
    "DETALHE DOS MOVIMENTOS",
    "Data Descrição Valor Saldo",
  ],
  BRADESCO: ["Bradesco Celular", "Extrato de: Agência:", "Movimentação entre:"],
  // Frases só do extrato do Inter. "Saldo do dia" NÃO entra — aparece no BB e, em maiúsculas, no
  // Itaú; e "Banco Inter" solto colidiria com um favorecido citado em outro extrato.
  INTER: ["Instituição: Banco Inter", "Saldo por transação", "(bloqueado + disponível)"],
};

export function detectarBancoLayout(texto: string): BancoLayout | null {
  let melhor: BancoLayout | null = null;
  let melhorContagem = 0;
  for (const [banco, frases] of Object.entries(MARCADORES) as [BancoLayout, string[]][]) {
    const contagem = frases.filter((frase) => texto.includes(frase)).length;
    if (contagem > melhorContagem) {
      melhorContagem = contagem;
      melhor = banco;
    }
  }
  return melhor;
}
