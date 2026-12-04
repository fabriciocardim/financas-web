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
        <h1 className="text-lg font-semibold text-slate-900">Categorias</h1>
        <button onClick={() => setEditando("novo")} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
          + Nova categoria
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={mostrarArquivadas} onChange={(e) => setMostrarArquivadas(e.target.checked)} />
        Mostrar arquivadas
      </label>

      {grupos.map((grupo) => {
        const categoriasDoGrupo = categoriasPorGrupo.get(grupo.id) ?? [];
        return (
          <div key={grupo.id} className="rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
            <div className="border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              {grupo.nome}
            </div>
            <div className="divide-y divide-slate-100">
              {categoriasDoGrupo.map((categoria) => (
                <div key={categoria.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <button onClick={() => setEditando(categoria)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm text-slate-800">
                      {categoria.nome} {categoria.arquivada && <span className="text-xs text-slate-400">(arquivada)</span>}
                    </p>
                    <p className="text-xs text-slate-400">
                      {categoria.natureza} · {categoria.recorrencia}
                    </p>
                  </button>
                  <div className="flex gap-2 text-xs">
                    <button onClick={() => arquivar(categoria)} className="text-brand-600 hover:underline">
                      {categoria.arquivada ? "Desarquivar" : "Arquivar"}
                    </button>
                    <button onClick={() => excluir(categoria)} className="text-despesa hover:underline">
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
              {categoriasDoGrupo.length === 0 && (
                <p className="px-4 py-3 text-sm text-slate-400">Nenhuma categoria neste grupo.</p>
              )}
            </div>
          </div>
        );
      })}

      {editando && <CategoriaFormModal categoria={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
