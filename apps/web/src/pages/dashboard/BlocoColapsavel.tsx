import { useState, type ReactNode } from "react";
import clsx from "clsx";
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
    <div className="border border-linha bg-papel-alto">
      <button onClick={() => setAberto((a) => !a)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="font-serif text-[15px] italic text-tinta">{titulo}</span>
        <span className="flex items-center gap-3">
          <span className={clsx("cifra text-[14px]", cor === "receita" ? "text-receita" : "text-despesa")}>
            {formatCentavosBRL(cor === "despesa" ? -Math.abs(totalCentavos) : totalCentavos)}
          </span>
          <span className="text-[11px] text-tinta-suave">{aberto ? "▾" : "▸"}</span>
        </span>
      </button>
      {aberto && <div className="space-y-3 border-t border-linha p-4">{children}</div>}
    </div>
  );
}
