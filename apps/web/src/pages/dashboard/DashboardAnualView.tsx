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
    <div className="space-y-5">
      <div className="flex items-center justify-center gap-4">
        <button onClick={() => onAnoChange(ano - 1)} className="px-1 text-lg text-tinta-suave hover:text-ledger-600">
          ‹
        </button>
        <span className="min-w-[80px] text-center font-serif text-lg italic text-tinta">{ano}</span>
        <button onClick={() => onAnoChange(ano + 1)} className="px-1 text-lg text-tinta-suave hover:text-ledger-600">
          ›
        </button>
      </div>

      <select
        value={categoriaId}
        onChange={(e) => onCategoriaChange(e.target.value)}
        className="w-full border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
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
          <div className="border border-linha p-5 text-center">
            <p className="text-[12px] text-tinta-suave">Acumulado de {ano}</p>
            <p className={clsx("mt-1 font-serif text-4xl italic", data.acumulado < 0 ? "text-despesa" : "text-receita")}>
              {formatCentavosBRL(data.acumulado)}
            </p>
            <div className="mt-3 flex justify-center gap-6 border-t border-linha pt-3 text-[12px]">
              <span className="text-tinta-suave">
                Despesa <span className="cifra text-despesa">{formatCentavosBRL(-data.despesaAno)}</span>
              </span>
              <span className="text-tinta-suave">
                Receita <span className="cifra text-receita">{formatCentavosBRL(data.receitaAno)}</span>
              </span>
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
    <details className="border border-linha bg-papel-alto">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-serif text-[15px] italic text-tinta">
        {nome}
        <span className={clsx("cifra text-[13px] not-italic", total < 0 ? "text-despesa" : "text-receita")}>
          {formatCentavosBRL(total)}
        </span>
      </summary>
      <div className="divide-y divide-linha border-t border-linha">
        {categorias.map((c) => {
          const liquido = c.receitaCentavos + c.despesaCentavos;
          return (
            <div key={c.chave} className="flex items-center justify-between px-4 py-2">
              <span className="truncate text-[13px] text-tinta">{c.rotulo}</span>
              <span className={clsx("cifra text-[13px]", liquido < 0 ? "text-despesa" : "text-receita")}>
                {formatCentavosBRL(liquido)}
              </span>
            </div>
          );
        })}
      </div>
    </details>
  );
}
