import { api } from "./client";
import type { ResumoPatrimonio } from "@/types";

export const patrimonioApi = {
  resumo: (mes: string) => api.get<ResumoPatrimonio>("/patrimonio/resumo", { params: { mes } }).then((r) => r.data),
  informarSaldo: (contaId: string, mes: string, saldoRealCentavos: number) =>
    api.post(`/patrimonio/contas/${contaId}/informar-saldo`, { saldoRealCentavos }, { params: { mes } }).then((r) => r.data),
  confirmar: (contaId: string, mes: string) =>
    api.post(`/patrimonio/contas/${contaId}/confirmar`, {}, { params: { mes } }).then((r) => r.data),
  desfazerConfirmacao: (contaId: string, mes: string) =>
    api.delete(`/patrimonio/contas/${contaId}/confirmar`, { params: { mes } }).then((r) => r.data),
};
