import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useCategorias } from "@/hooks/useCadastros";
import { dashboardApi } from "@/api/dashboard";
import { formatCentavosBRL } from "@/lib/money";

export function DashboardAnualView({
  ano,
  onAnoChange,
  categoriaId,
  onCategoriaChange,
}: {
  ano: number;
  onAnoChange: (ano: number) => void;
  categoriaId: string;
  onCategoriaChange: (id: string) => void;
}) {
  const { data: categorias = [] } = useCategorias();
  const { data } = useQuery({
    queryKey: ["dashboard", "anual", ano, categoriaId],
    queryFn: () => dashboardApi.anual(ano, categoriaId || undefined),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-3">
        <button onClick={() => onAnoChange(ano - 1)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
          ‹
        </button>
        <span className="min-w-[80px] text-center text-sm font-medium text-slate-900">{ano}</span>
        <button onClick={() => onAnoChange(ano + 1)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
          ›
        </button>
      </div>

      <select
        value={categoriaId}
        onChange={(e) => onCategoriaChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      >
        <option value="">Todas as categorias</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>

      {data && (
        <>
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs text-slate-500">Acumulado de {ano}</p>
            <p className={clsx("text-xl font-semibold", data.acumulado < 0 ? "text-despesa" : "text-receita")}>
              {formatCentavosBRL(data.acumulado)}
            </p>
            <div className="mt-2 flex justify-between text-sm">
              <span className="text-despesa">Despesa: {formatCentavosBRL(-data.despesaAno)}</span>
              <span className="text-receita">Receita: {formatCentavosBRL(data.receitaAno)}</span>
            </div>
          </div>

          {data.grupos.map((grupo) => (
            <GrupoAnual key={grupo.grupoId} nome={grupo.nome} categorias={grupo.categorias} />
          ))}
        </>
      )}
    </div>
  );
}

function GrupoAnual({ nome, categorias }: { nome: string; categorias: { chave: string; rotulo: string; receitaCentavos: number; despesaCentavos: number }[] }) {
  const total = categorias.reduce((acc, c) => acc + c.receitaCentavos + c.despesaCentavos, 0);
  return (
    <details className="rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-slate-800">
        {nome}
        <span className={total < 0 ? "text-despesa" : "text-receita"}>{formatCentavosBRL(total)}</span>
      </summary>
      <div className="divide-y divide-slate-100 border-t border-slate-100">
        {categorias.map((c) => {
          const liquido = c.receitaCentavos + c.despesaCentavos;
          return (
            <div key={c.chave} className="flex items-center justify-between px-4 py-2">
              <span className="text-sm text-slate-700">{c.rotulo}</span>
              <span className={clsx("text-sm font-medium", liquido < 0 ? "text-despesa" : "text-receita")}>
                {formatCentavosBRL(liquido)}
              </span>
            </div>
          );
        })}
      </div>
    </details>
  );
}
