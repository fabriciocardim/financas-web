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
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-tinta-suave hover:text-tinta">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="bg-ledger-500 px-4 py-2 text-[13px] font-medium text-papel-alto hover:bg-ledger-600 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Nome</label>
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
      </div>

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Grupo</label>
        <select
          value={grupoId}
          onChange={(e) => setGrupoId(e.target.value)}
          disabled={Boolean(categoria)}
          className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none disabled:bg-linha/40"
        >
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome}
            </option>
          ))}
        </select>
        {categoria && <p className="mt-1 text-[11px] text-tinta-suave">O grupo não pode ser alterado depois de criada.</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Natureza</label>
          <select value={natureza} onChange={(e) => setNatureza(e.target.value as NaturezaCategoria)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none">
            {NATUREZAS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Recorrência</label>
          <select value={recorrencia} onChange={(e) => setRecorrencia(e.target.value as RecorrenciaCategoria)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none">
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
