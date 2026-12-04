import { avancar, nomeMes } from "@/lib/competencia";

export function SeletorMes({ mes, onChange }: { mes: string; onChange: (mes: string) => void }) {
  return (
    <div className="flex items-center justify-center gap-4">
      <button
        onClick={() => onChange(avancar(mes, -1))}
        className="px-1 text-lg text-tinta-suave hover:text-ledger-600"
        aria-label="Mês anterior"
      >
        ‹
      </button>
      <span className="min-w-[160px] text-center font-serif text-lg italic text-tinta">{nomeMes(mes)}</span>
      <button
        onClick={() => onChange(avancar(mes, 1))}
        className="px-1 text-lg text-tinta-suave hover:text-ledger-600"
        aria-label="Próximo mês"
      >
        ›
      </button>
    </div>
  );
}
