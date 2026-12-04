import { avancar, nomeMes } from "@/lib/competencia";

export function SeletorMes({ mes, onChange }: { mes: string; onChange: (mes: string) => void }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <button
        onClick={() => onChange(avancar(mes, -1))}
        className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        aria-label="Mês anterior"
      >
        ‹
      </button>
      <span className="min-w-[160px] text-center text-sm font-medium text-slate-900">{nomeMes(mes)}</span>
      <button
        onClick={() => onChange(avancar(mes, 1))}
        className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        aria-label="Próximo mês"
      >
        ›
      </button>
    </div>
  );
}
