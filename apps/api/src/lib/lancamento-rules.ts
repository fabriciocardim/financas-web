import type { TipoLancamento } from "./enums.js";

/** RN-13: o sinal do valor é sempre recalculado pelo backend, nunca confiado ao cliente. */
export function sinalCorreto(valorCentavos: number, tipo: TipoLancamento, estornoDe?: string | null): number {
  const abs = Math.abs(valorCentavos);
  if (estornoDe) return abs; // estorno é sempre positivo
  if (tipo === "DESPESA") return -abs;
  if (tipo === "RECEITA") return abs;
  if (tipo === "PAGAMENTO_FATURA") return -abs;
  return valorCentavos; // TRANSFERENCIA, AJUSTE: sinal livre (já vem correto por perna)
}

/** Valor como deve ser exibido na UI (pode diferir do sinal de armazenamento só para estorno). */
export function valorExibido(valorCentavos: number, tipo: TipoLancamento): number {
  const abs = Math.abs(valorCentavos);
  if (tipo === "DESPESA") return -abs;
  if (tipo === "RECEITA") return abs;
  return valorCentavos;
}

export interface ValidarLancamentoInput {
  tipo: TipoLancamento;
  categoriaId?: string | null;
  contaId?: string | null;
  cartaoId?: string | null;
}

/** Invariantes de conta/cartão/categoria por tipo. Lança erro com mensagem amigável se inválido. */
export function validarInvariantes(input: ValidarLancamentoInput): void {
  const { tipo, categoriaId, contaId, cartaoId } = input;

  if (tipo === "PAGAMENTO_FATURA") {
    if (!contaId || !cartaoId) {
      throw new Error("Pagamento de fatura exige conta e cartão");
    }
    if (categoriaId) {
      throw new Error("Pagamento de fatura não pode ter categoria");
    }
    return;
  }

  const temConta = Boolean(contaId);
  const temCartao = Boolean(cartaoId);
  if (temConta === temCartao) {
    throw new Error("Lançamento precisa ter exatamente uma conta OU um cartão");
  }

  if (tipo === "TRANSFERENCIA" || tipo === "AJUSTE") {
    if (categoriaId) {
      throw new Error(`${tipo} não pode ter categoria`);
    }
    return;
  }

  if (tipo === "RECEITA" || tipo === "DESPESA") {
    if (!categoriaId) {
      throw new Error("Categoria é obrigatória para receita/despesa");
    }
  }
}
