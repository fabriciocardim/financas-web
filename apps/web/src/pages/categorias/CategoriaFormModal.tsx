import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { useGrupos } from "@/hooks/useCadastros";
import { categoriasApi } from "@/api/cadastros";
import type { Categoria, NaturezaCategoria, RecorrenciaCategoria } from "@/types";

const NATUREZAS: NaturezaCategoria[] = ["FIXA", "VARIAVEL", "EVENTUAL"];
const RECORRENCIAS: RecorrenciaCategoria[] = ["MENSAL", "ANUAL", "NENHUMA"];

export function CategoriaFormModal({ categoria, onClose }: { categoria: Categoria | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: grupos = [] } = useGrupos();

  const [nome, setNome] = useState(categoria?.nome ?? "");
  const [grupoId, setGrupoId] = useState(categoria?.grupoId ?? grupos[0]?.id ?? "");
  const [natureza, setNatureza] = useState<NaturezaCategoria>(categoria?.natureza ?? "VARIAVEL");
  const [recorrencia, setRecorrencia] = useState<RecorrenciaCategoria>(categoria?.recorrencia ?? "MENSAL");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!nome.trim() || !grupoId) return setErro("Preencha nome e grupo");
    setSalvando(true);
    try {
      if (categoria) {
        await categoriasApi.atualizar(categoria.id, { nome, natureza, recorrencia });
      } else {
        await categoriasApi.criar({ nome, grupoId, natureza, recorrencia });
      }
      await queryClient.invalidateQueries({ queryKey: ["categorias"] });
      await queryClient.invalidateQueries({ queryKey: ["grupos"] });
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title={categoria ? "Editar categoria" : "Nova categoria"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Nome</label>
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Grupo</label>
        <select
          value={grupoId}
          onChange={(e) => setGrupoId(e.target.value)}
          disabled={Boolean(categoria)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        >
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome}
            </option>
          ))}
        </select>
        {categoria && <p className="mt-1 text-xs text-slate-400">O grupo não pode ser alterado depois de criada.</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Natureza</label>
          <select value={natureza} onChange={(e) => setNatureza(e.target.value as NaturezaCategoria)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {NATUREZAS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Recorrência</label>
          <select value={recorrencia} onChange={(e) => setRecorrencia(e.target.value as RecorrenciaCategoria)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {RECORRENCIAS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
