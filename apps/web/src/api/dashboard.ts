import { api } from "./client";
import type { DashboardAnual, DashboardMensal, Lancamento } from "@/types";

export const dashboardApi = {
  mensal: (mes: string, categoriaId?: string) =>
    api.get<DashboardMensal>("/dashboard/mensal", { params: { mes, categoriaId } }).then((r) => r.data),
  anual: (ano: number, categoriaId?: string) =>
    api.get<DashboardAnual>("/dashboard/anual", { params: { ano, categoriaId } }).then((r) => r.data),
  saldoEmContas: (mes: string) =>
    api
      .get<{ saldoEmContas: number | null }>("/dashboard/saldo-em-contas", { params: { mes } })
      .then((r) => r.data.saldoEmContas),
  detalheCategoria: (categoriaId: string, mes: string, tipo: "RECEITA" | "DESPESA") =>
    api
      .get<Lancamento[]>(`/dashboard/categorias/${categoriaId}/detalhe`, { params: { mes, tipo } })
      .then((r) => r.data),
};
