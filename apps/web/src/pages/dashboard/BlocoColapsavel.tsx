import { useState, type ReactNode } from "react";
import { formatCentavosBRL } from "@/lib/money";

export function BlocoColapsavel({
  titulo,
  totalCentavos,
  cor,
  children,
}: {
  titulo: string;
  totalCentavos: number;
  cor: "receita" | "despesa";
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
      <button onClick={() => setAberto((a) => !a)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="text-sm font-medium text-slate-800">{titulo}</span>
        <span className="flex items-center gap-2">
          <span className={cor === "receita" ? "text-sm font-semibold text-receita" : "text-sm font-semibold text-despesa"}>
            {formatCentavosBRL(cor === "despesa" ? -Math.abs(totalCentavos) : totalCentavos)}
          </span>
          <span className="text-xs text-slate-400">{aberto ? "▾" : "▸"}</span>
        </span>
      </button>
      {aberto && <div className="space-y-3 border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}
