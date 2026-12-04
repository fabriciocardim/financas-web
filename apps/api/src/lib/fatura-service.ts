import { prisma } from "../prisma.js";
import { datasDaFatura } from "./competencia.js";

export type StatusFatura = "ABERTA" | "FECHADA" | "PAGA";

export interface ResumoFatura {
  cartaoId: string;
  competencia: string;
  fechamento: string;
  vencimento: string;
  totalCentavos: number;
  status: StatusFatura;
}

/** Já existe PAGAMENTO_FATURA para esse cartão+competência? (idempotência do pagamento, FR-002) */
export async function jaPagou(cartaoId: string, competencia: string): Promise<boolean> {
  const pagamento = await prisma.lancamento.findFirst({
    where: { cartaoId, competencia, tipo: "PAGAMENTO_FATURA" },
  });
  return pagamento != null;
}

/** Espelha FaturaRepository.resumo do app original: total somado em tempo real, nunca persistido. */
export async function resumoFatura(
  cartaoId: string,
  competencia: string,
  hoje: string = new Date().toISOString().slice(0, 10),
): Promise<ResumoFatura> {
  const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: cartaoId } });
  const { fechamento, vencimento } = datasDaFatura(competencia, cartao.diaFechamento, cartao.diaVencimento);

  const despesas = await prisma.lancamento.aggregate({
    where: { cartaoId, competencia, tipo: "DESPESA" },
    _sum: { valorCentavos: true },
  });
  const totalCentavos = Math.abs(despesas._sum.valorCentavos ?? 0);

  const paga = await jaPagou(cartaoId, competencia);
  const status: StatusFatura = paga ? "PAGA" : hoje > fechamento ? "FECHADA" : "ABERTA";

  return { cartaoId, competencia, fechamento, vencimento, totalCentavos, status };
}
