import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { dashboardApi } from "@/api/dashboard";
import { formatCentavosBRL } from "@/lib/money";
import { mesAtualIso, nomeMes } from "@/lib/competencia";
import { useAuth } from "@/context/AuthContext";

export function HomePage() {
  const { user } = useAuth();
  const mes = mesAtualIso();
  const { data } = useQuery({ queryKey: ["dashboard", "mensal", mes], queryFn: () => dashboardApi.mensal(mes) });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl italic text-tinta">Olá, {user?.nome}</h1>
        <p className="text-[13px] text-tinta-suave">{nomeMes(mes)}</p>
      </div>

      <div className="border border-linha p-5 text-center">
        <p className="text-[12px] text-tinta-suave">Saldo do mês</p>
        <p className={clsx("mt-1 font-serif text-4xl italic", data && data.saldoDoMes < 0 ? "text-despesa" : "text-receita")}>
          {data ? formatCentavosBRL(data.saldoDoMes) : "—"}
        </p>
        <div className="mt-3 flex justify-center gap-6 border-t border-linha pt-3 text-[12px]">
          <span className="text-tinta-suave">
            Em contas{" "}
            <span className="cifra text-tinta">{data?.saldoEmContas != null ? formatCentavosBRL(data.saldoEmContas) : "—"}</span>
          </span>
          <span className="text-tinta-suave">
            Despesas{" "}
            <span className="cifra text-despesa">{data ? formatCentavosBRL(-data.totalDespesa) : "—"}</span>
          </span>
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
            className="border border-linha bg-papel-alto p-4 text-center text-[13px] font-medium text-tinta hover:border-ledger-300 hover:text-ledger-700"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
