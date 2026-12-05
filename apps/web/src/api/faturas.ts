import { api } from "./client";
import type { Lancamento, ResumoFatura } from "@/types";

export const faturasApi = {
  fatura: (cartaoId: string, competencia: string) =>
    api
      .get<{ resumo: ResumoFatura; lancamentos: Lancamento[]; semLancamento: boolean }>(`/cartoes/${cartaoId}/faturas/${competencia}`)
      .then((r) => r.data),
  pagar: (
    cartaoId: string,
    competencia: string,
    payload: { contaId: string; valorCentavos: number; data: string; observacao?: string | null },
  ) => api.post<Lancamento>(`/cartoes/${cartaoId}/faturas/${competencia}/pagar`, payload).then((r) => r.data),
  confirmarSemLancamento: (cartaoId: string, competencia: string) =>
    api.post<{ ok: boolean; semLancamento: boolean }>(`/cartoes/${cartaoId}/faturas/${competencia}/sem-lancamento`).then((r) => r.data),
  desfazerSemLancamento: (cartaoId: string, competencia: string) =>
    api.delete<{ ok: boolean; semLancamento: boolean }>(`/cartoes/${cartaoId}/faturas/${competencia}/sem-lancamento`).then((r) => r.data),
};
