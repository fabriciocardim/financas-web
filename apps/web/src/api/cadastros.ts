import { api } from "./client";
import type { Cartao, Categoria, Conta, Grupo, Membro } from "@/types";

export const membrosApi = {
  listar: () => api.get<Membro[]>("/membros").then((r) => r.data),
};

export const gruposApi = {
  listar: () => api.get<Grupo[]>("/grupos").then((r) => r.data),
};

export const categoriasApi = {
  listar: (incluirArquivadas = false) =>
    api.get<Categoria[]>("/categorias", { params: { incluirArquivadas } }).then((r) => r.data),
  criar: (data: Partial<Categoria>) => api.post<Categoria>("/categorias", data).then((r) => r.data),
  atualizar: (id: string, data: Partial<Categoria>) =>
    api.put<Categoria>(`/categorias/${id}`, data).then((r) => r.data),
  arquivar: (id: string) => api.post<Categoria>(`/categorias/${id}/arquivar`).then((r) => r.data),
  desarquivar: (id: string) => api.post<Categoria>(`/categorias/${id}/desarquivar`).then((r) => r.data),
  excluir: (id: string) => api.delete(`/categorias/${id}`).then((r) => r.data),
};

export const contasApi = {
  listar: (incluirInativas = false) =>
    api.get<Conta[]>("/contas", { params: { incluirInativas } }).then((r) => r.data),
  criar: (data: Partial<Conta>) => api.post<Conta>("/contas", data).then((r) => r.data),
  atualizar: (id: string, data: Partial<Conta>) => api.put<Conta>(`/contas/${id}`, data).then((r) => r.data),
  arquivar: (id: string) => api.post<Conta>(`/contas/${id}/arquivar`).then((r) => r.data),
  reativar: (id: string) => api.post<Conta>(`/contas/${id}/reativar`).then((r) => r.data),
  saldoAte: (id: string, ate: string) =>
    api.get<{ saldoCentavos: number }>(`/contas/${id}/saldo`, { params: { ate } }).then((r) => r.data.saldoCentavos),
};

export const cartoesApi = {
  listar: (incluirInativos = false) =>
    api.get<Cartao[]>("/cartoes", { params: { incluirInativos } }).then((r) => r.data),
  criar: (data: Partial<Cartao>) => api.post<Cartao>("/cartoes", data).then((r) => r.data),
  atualizar: (id: string, data: Partial<Cartao>) => api.put<Cartao>(`/cartoes/${id}`, data).then((r) => r.data),
  arquivar: (id: string) => api.post<Cartao>(`/cartoes/${id}/arquivar`).then((r) => r.data),
  reativar: (id: string) => api.post<Cartao>(`/cartoes/${id}/reativar`).then((r) => r.data),
};
