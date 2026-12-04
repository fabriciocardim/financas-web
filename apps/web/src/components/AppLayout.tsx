import { NavLink, Outlet } from "react-router-dom";
import clsx from "clsx";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Início" },
  { to: "/lancamentos", label: "Lançamentos" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/orcamento", label: "Orçamento" },
  { to: "/contas", label: "Contas" },
  { to: "/cartoes", label: "Cartões" },
  { to: "/categorias", label: "Categorias" },
];

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 flex-col border-r border-linha bg-papel-alto px-0 py-6 sm:flex">
        <div className="mb-8 px-5">
          <h1 className="font-serif text-xl italic text-tinta">Finanças</h1>
          <p className="mt-0.5 text-[12px] text-tinta-suave">{user?.nome}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                clsx(
                  "border-l-2 px-3 py-2 text-[13px] transition-colors",
                  isActive
                    ? "border-ledger-500 bg-ledger-50/60 font-medium text-ledger-700"
                    : "border-transparent text-tinta-suave hover:border-linha hover:text-tinta",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-2">
          <button
            onClick={() => logout()}
            className="w-full border-l-2 border-transparent px-3 py-2 text-left text-[13px] text-tinta-suave hover:border-linha hover:text-tinta"
          >
            Sair
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-linha bg-papel-alto px-4 py-3 sm:hidden">
          <h1 className="font-serif text-lg italic text-tinta">Finanças</h1>
          <button onClick={() => logout()} className="text-[13px] text-tinta-suave">
            Sair
          </button>
        </header>

        <main className="flex-1 overflow-y-auto bg-papel p-4 sm:p-8">
          <Outlet />
        </main>

        <nav className="flex justify-between border-t border-linha bg-papel-alto px-1 py-1 sm:hidden">
          {NAV_ITEMS.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                clsx(
                  "flex-1 border-t-2 px-1 py-2 text-center text-[11px]",
                  isActive
                    ? "border-ledger-500 font-medium text-ledger-700"
                    : "border-transparent text-tinta-suave",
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
