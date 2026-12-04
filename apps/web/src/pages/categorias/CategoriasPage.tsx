import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGrupos, useCategorias } from "@/hooks/useCadastros";
import { categoriasApi } from "@/api/cadastros";
import { CategoriaFormModal } from "./CategoriaFormModal";
import type { Categoria } from "@/types";

export function CategoriasPage() {
  const queryClient = useQueryClient();
  const [mostrarArquivadas, setMostrarArquivadas] = useState(false);
  const { data: grupos = [] } = useGrupos();
  const { data: categorias = [] } = useCategorias(mostrarArquivadas);
  const [editando, setEditando] = useState<Categoria | null | "novo">(null);

  const categoriasPorGrupo = useMemo(() => {
    const mapa = new Map<string, Categoria[]>();
    for (const c of categorias) {
      mapa.set(c.grupoId, [...(mapa.get(c.grupoId) ?? []), c]);
    }
    return mapa;
  }, [categorias]);

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ["grupos"] });
    queryClient.invalidateQueries({ queryKey: ["categorias"] });
  }

  async function arquivar(categoria: Categoria) {
    if (categoria.arquivada) await categoriasApi.desarquivar(categoria.id);
    else await categoriasApi.arquivar(categoria.id);
    invalidar();
  }

  async function excluir(categoria: Categoria) {
    if (!confirm(`Excluir "${categoria.nome}"? Só funciona se não houver lançamentos vinculados.`)) return;
    try {
      await categoriasApi.excluir(categoria.id);
      invalidar();
    } catch {
      alert("Categoria tem lançamentos vinculados. Use arquivar.");
    }
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-xl italic text-tinta">Categorias</h1>
        <button onClick={() => setEditando("novo")} className="bg-ledger-500 px-3 py-2 text-[13px] font-medium text-papel-alto hover:bg-ledger-600">
          + Nova categoria
        </button>
      </div>

      <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
        <input type="checkbox" checked={mostrarArquivadas} onChange={(e) => setMostrarArquivadas(e.target.checked)} />
        Mostrar arquivadas
      </label>

      {grupos.map((grupo) => {
        const categoriasDoGrupo = categoriasPorGrupo.get(grupo.id) ?? [];
        return (
          <div key={grupo.id} className="border border-linha bg-papel-alto">
            <div className="border-b border-linha px-4 py-2 text-[12px] text-tinta-suave">
              {grupo.nome}
            </div>
            <div className="divide-y divide-linha">
              {categoriasDoGrupo.map((categoria) => (
                <div key={categoria.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <button onClick={() => setEditando(categoria)} className="min-w-0 flex-1 text-left">
                    <p className="truncate font-serif text-[14px] text-tinta">
                      {categoria.nome} {categoria.arquivada && <span className="text-[11px] text-tinta-suave">(arquivada)</span>}
                    </p>
                    <p className="text-[11px] text-tinta-suave">
                      {categoria.natureza} · {categoria.recorrencia}
                    </p>
                  </button>
                  <div className="flex gap-2 text-xs">
                    <button onClick={() => arquivar(categoria)} className="text-ledger-600 hover:underline">
                      {categoria.arquivada ? "Desarquivar" : "Arquivar"}
                    </button>
                    <button onClick={() => excluir(categoria)} className="text-despesa hover:underline">
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
              {categoriasDoGrupo.length === 0 && (
                <p className="px-4 py-3 text-[13px] text-tinta-suave">Nenhuma categoria neste grupo.</p>
              )}
            </div>
          </div>
        );
      })}

      {editando && <CategoriaFormModal categoria={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
