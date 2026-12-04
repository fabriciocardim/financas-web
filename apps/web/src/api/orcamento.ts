import { api } from "./client";
import type { OrcamentoItem } from "@/types";

export const orcamentoApi = {
  primeiroAno: () => api.get<{ ano: number | null }>("/orcamento/anos/primeiro").then((r) => r.data.ano),
  listarAno: (ano: number) => api.get<OrcamentoItem[]>(`/orcamento/${ano}`).then((r) => r.data),
  realizadoDoMes: (ano: number, mes: string) =>
    api.get<Record<string, number>>(`/orcamento/${ano}/realizado/${mes}`).then((r) => r.data),
  mediaSugerida: (referencia: string, quantidade: 3 | 6 | 12, fechados = false) =>
    api
      .get<Record<string, number>>("/orcamento/media/sugerida", { params: { referencia, quantidade, fechados } })
      .then((r) => r.data),
  definirPadrao: (ano: number, categoriaId: string, valorCentavos: number) =>
    api
      .put<{ preenchidos: number; mantidos: number }>(`/orcamento/${ano}/categorias/${categoriaId}/padrao`, {
        valorCentavos,
      })
      .then((r) => r.data),
  definirMes: (ano: number, categoriaId: string, mes: number, valorCentavos: number) =>
    api
      .put<OrcamentoItem>(`/orcamento/${ano}/categorias/${categoriaId}/meses/${mes}`, { valorCentavos })
      .then((r) => r.data),
  restaurarPadrao: (ano: number, categoriaId: string, mes: number) =>
    api.post<OrcamentoItem>(`/orcamento/${ano}/categorias/${categoriaId}/meses/${mes}/restaurar-padrao`).then((r) => r.data),
  aplicarAPartirDe: (ano: number, categoriaId: string, mesInicial: number, valorCentavos: number) =>
    api
      .post<{ mesesEscritos: number }>(`/orcamento/${ano}/categorias/${categoriaId}/aplicar`, {
        mesInicial,
        valorCentavos,
      })
      .then((r) => r.data.mesesEscritos),
  previewAplicar: (ano: number, categoriaId: string, mesInicial: number, valorCentavos: number) =>
    api
      .get<{ substituicoes: number }>(`/orcamento/${ano}/categorias/${categoriaId}/aplicar/preview`, {
        params: { mesInicial, valorCentavos },
      })
      .then((r) => r.data.substituicoes),
  copiarDeAno: (ano: number, anoOrigem: number) =>
    api.post<{ copiados: number; mantidos: number }>(`/orcamento/${ano}/copiar-de/${anoOrigem}`).then((r) => r.data),
  forcarPadrao: (ano: number) =>
    api.post<{ categorias: number; meses: number }>(`/orcamento/${ano}/forcar-padrao`).then((r) => r.data),
  previewForcarPadrao: (ano: number) =>
    api.get<{ categorias: number; meses: number }>(`/orcamento/${ano}/forcar-padrao/preview`).then((r) => r.data),
};
