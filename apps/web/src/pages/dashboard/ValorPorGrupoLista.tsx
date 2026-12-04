import { formatCentavosBRL } from "@/lib/money";
import type { ValorPorGrupo } from "@/types";

export function ValorPorGrupoLista({
  titulo,
  itens,
  tipo,
  onClickCategoria,
}: {
  titulo: string;
  itens: ValorPorGrupo[];
  tipo: "RECEITA" | "DESPESA";
  onClickCategoria?: (categoriaId: string, rotulo: string) => void;
}) {
  const filtrados = itens.filter((v) => (tipo === "RECEITA" ? v.receitaCentavos !== 0 : v.despesaCentavos !== 0));
  if (filtrados.length === 0) return null;

  return (
    <div>
      <p className="mb-1 text-[11px] text-tinta-suave">{titulo}</p>
      <div className="divide-y divide-linha border border-linha">
        {filtrados.map((v) => {
          const valor = tipo === "RECEITA" ? v.receitaCentavos : v.despesaCentavos;
          const clicavel = onClickCategoria && v.categoriaId != null;
          const Conteudo = (
            <>
              <span className="truncate text-[13px] text-tinta">{v.rotulo}</span>
              <span className={`cifra text-[13px] ${tipo === "RECEITA" ? "text-receita" : "text-despesa"}`}>
                {formatCentavosBRL(tipo === "RECEITA" ? valor : -Math.abs(valor))}
              </span>
            </>
          );
          return clicavel ? (
            <button
              key={v.chave}
              onClick={() => onClickCategoria!(v.categoriaId as string, v.rotulo)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-ledger-50/50"
            >
              {Conteudo}
            </button>
          ) : (
            <div key={v.chave} className="flex items-center justify-between gap-2 px-3 py-2">
              {Conteudo}
            </div>
          );
        })}
      </div>
    </div>
  );
}
