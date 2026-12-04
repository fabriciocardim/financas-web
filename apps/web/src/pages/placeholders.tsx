import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "@/api/dashboard";
import { formatCentavosBRL } from "@/lib/money";
import { mesAtualIso, nomeMes } from "@/lib/competencia";
import { useAuth } from "@/context/AuthContext";

export function HomePage() {
  const { user } = useAuth();
  const mes = mesAtualIso();
  const { data } = useQuery({ queryKey: ["dashboard", "mensal", mes], queryFn: () => dashboardApi.mensal(mes) });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Olá, {user?.nome}</h1>
        <p className="text-sm text-slate-500">{nomeMes(mes)}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs text-slate-500">Saldo do mês</p>
          <p className={data && data.saldoDoMes < 0 ? "text-lg font-semibold text-despesa" : "text-lg font-semibold text-receita"}>
            {data ? formatCentavosBRL(data.saldoDoMes) : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs text-slate-500">Saldo em contas</p>
          <p className="text-lg font-semibold text-slate-900">
            {data?.saldoEmContas != null ? formatCentavosBRL(data.saldoEmContas) : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs text-slate-500">Despesas do mês</p>
          <p className="text-lg font-semibold text-despesa">{data ? formatCentavosBRL(-data.totalDespesa) : "—"}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { to: "/lancamentos", label: "Lançamentos" },
          { to: "/dashboard", label: "Dashboard" },
          { to: "/orcamento", label: "Orçamento" },
          { to: "/contas", label: "Contas" },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="rounded-xl bg-white p-4 text-center text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-100 hover:bg-slate-50"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
