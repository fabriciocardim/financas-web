/**
 * Dicionário inicial de palavras-chave → nome da categoria (RN-10c). Dado de referência fixo, sem
 * tabela própria — resolvido para o id da Categoria em tempo de execução.
 */
export const DICIONARIO_POR_PALAVRA_CHAVE: Record<string, string> = {
  COELBA: "Energia Elétrica",
  NEOENERGIA: "Energia Elétrica",
  EMBASA: "Água",
  DROGA: "Remédios",
  FARMA: "Remédios",
  POSTO: "Combustível",
  IFOOD: "Alimentação",
  "REND PAGO": "Aplicações",
  "REND FACIL": "Aplicações",
  "REND FÁCIL": "Aplicações",
  SALARIO: "Salários",
  SALÁRIO: "Salários",
  FATURA: "Cartão de crédito",
};
