import { api } from "./client";
import type { Lancamento, ResumoFatura } from "@/types";

export const faturasApi = {
  competenciaAtual: (cartaoId: string) =>
    api.get<{ competencia: string }>(`/cartoes/${cartaoId}/competencia-atual`).then((r) => r.data.competencia),
  fatura: (cartaoId: string, competencia: string) =>
    api
      .get<{ resumo: ResumoFatura; lancamentos: Lancamento[] }>(`/cartoes/${cartaoId}/faturas/${competencia}`)
      .then((r) => r.data),
  pagar: (
    cartaoId: string,
    competencia: string,
    payload: { contaId: string; valorCentavos: number; data: string; observacao?: string | null },
  ) => api.post<Lancamento>(`/cartoes/${cartaoId}/faturas/${competencia}/pagar`, payload).then((r) => r.data),
};
