import { NavLink, Outlet } from "react-router-dom";
import clsx from "clsx";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Início" },
  { to: "/lancamentos", label: "Lançamentos" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/orcamento", label: "Orçamento" },
  { to: "/contas", label: "Contas" },
  { to: "/cartoes/fatura", label: "Cartões" },
  { to: "/categorias", label: "Categorias" },
  { to: "/patrimonio", label: "Patrimônio" },
  { to: "/backup", label: "Backup" },
];

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-full">
      <aside className="hidden w-56 flex-col border-r border-slate-200 bg-white px-3 py-4 sm:flex">
        <div className="mb-6 px-2">
          <h1 className="text-lg font-semibold text-slate-900">Finanças</h1>
          <p className="text-xs text-slate-500">{user?.nome}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                clsx(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-100",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={() => logout()}
          className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-500 hover:bg-slate-100"
        >
          Sair
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:hidden">
          <h1 className="text-lg font-semibold">Finanças</h1>
          <button onClick={() => logout()} className="text-sm text-slate-500">
            Sair
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>

        <nav className="flex justify-between border-t border-slate-200 bg-white px-2 py-1 sm:hidden">
          {NAV_ITEMS.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                clsx(
                  "flex-1 rounded-lg px-1 py-2 text-center text-[11px] font-medium",
                  isActive ? "text-brand-700" : "text-slate-500",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
