import { api } from "./client";
import type { Ativo, AvaliacaoAtivo } from "@/types";

export const ativosApi = {
  listar: (incluirArquivados = false) =>
    api.get<Ativo[]>("/ativos", { params: { incluirArquivados } }).then((r) => r.data),
  criar: (data: Partial<Ativo>) => api.post<Ativo>("/ativos", data).then((r) => r.data),
  atualizar: (id: string, data: Partial<Ativo>) => api.put<Ativo>(`/ativos/${id}`, data).then((r) => r.data),
  arquivar: (id: string) => api.post<Ativo>(`/ativos/${id}/arquivar`).then((r) => r.data),
  reativar: (id: string) => api.post<Ativo>(`/ativos/${id}/reativar`).then((r) => r.data),
  avaliacoes: (id: string) => api.get<AvaliacaoAtivo[]>(`/ativos/${id}/avaliacoes`).then((r) => r.data),
  salvarAvaliacao: (id: string, competencia: string, valorCentavos: number) =>
    api.put<AvaliacaoAtivo>(`/ativos/${id}/avaliacoes/${competencia}`, { valorCentavos }).then((r) => r.data),
};
