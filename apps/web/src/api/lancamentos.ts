import { api } from "./client";
import type { Lancamento } from "@/types";

export interface CriarLancamentoInput {
  data: string;
  descricao: string;
  valorCentavos: number;
  tipo: "RECEITA" | "DESPESA";
  categoriaId?: string | null;
  contaId?: string | null;
  cartaoId?: string | null;
  membroId?: string;
  observacao?: string | null;
  numeroParcelas?: number;
}

export const lancamentosApi = {
  mesInicial: () => api.get<{ mes: string }>("/lancamentos/mes-inicial").then((r) => r.data.mes),
  ultimo: () => api.get<Lancamento | null>("/lancamentos/ultimo").then((r) => r.data),
  listar: (params: { mes?: string; contaId?: string; busca?: string }) =>
    api.get<Lancamento[]>("/lancamentos", { params }).then((r) => r.data),
  obter: (id: string) => api.get<Lancamento>(`/lancamentos/${id}`).then((r) => r.data),
  criar: (data: CriarLancamentoInput) => api.post<Lancamento | Lancamento[]>("/lancamentos", data).then((r) => r.data),
  atualizar: (id: string, data: Partial<Pick<Lancamento, "data" | "descricao" | "valorCentavos" | "categoriaId" | "observacao">>) =>
    api.put<Lancamento>(`/lancamentos/${id}`, data).then((r) => r.data),
  excluir: (id: string) => api.delete<{ apagados: Lancamento[] }>(`/lancamentos/${id}`).then((r) => r.data),
  restaurar: (lancamentos: Lancamento[]) =>
    api.post<Lancamento[]>("/lancamentos/restaurar", { lancamentos }).then((r) => r.data),
  criarTransferencia: (data: {
    origemContaId: string;
    destinoContaId: string;
    valorCentavos: number;
    data: string;
    observacao?: string | null;
  }) => api.post("/lancamentos/transferencias", data).then((r) => r.data),
  atualizarTransferencia: (
    transferenciaId: string,
    data: { valorCentavos: number; data: string; descricao: string },
  ) => api.put(`/lancamentos/transferencias/${transferenciaId}`, data).then((r) => r.data),
  transformarEmTransferencia: (id: string, contaDestinoId: string) =>
    api.post(`/lancamentos/${id}/transformar-em-transferencia`, { contaDestinoId }).then((r) => r.data),
  limparMes: (anoMes: string) => api.delete(`/lancamentos/mes/${anoMes}`).then((r) => r.data),
  limparTudo: () => api.delete("/lancamentos").then((r) => r.data),
};
