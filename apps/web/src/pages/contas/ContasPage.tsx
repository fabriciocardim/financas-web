import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useContas } from "@/hooks/useCadastros";
import { contasApi } from "@/api/cadastros";
import { formatCentavosBRL } from "@/lib/money";
import { ContaFormModal } from "./ContaFormModal";
import type { Conta } from "@/types";

export function ContasPage() {
  const queryClient = useQueryClient();
  const [incluirInativas, setIncluirInativas] = useState(false);
  const { data: contas = [] } = useContas(incluirInativas);
  const [editando, setEditando] = useState<Conta | null | "novo">(null);

  async function alternarAtiva(conta: Conta) {
    if (conta.ativa) await contasApi.arquivar(conta.id);
    else await contasApi.reativar(conta.id);
    queryClient.invalidateQueries({ queryKey: ["contas"] });
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Contas</h1>
        <div className="flex gap-2">
          <Link to="/importacao/extrato" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Importar extrato
          </Link>
          <button onClick={() => setEditando("novo")} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
            + Nova conta
          </button>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={incluirInativas} onChange={(e) => setIncluirInativas(e.target.checked)} />
        Mostrar arquivadas
      </label>

      <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        {contas.map((conta) => (
          <div key={conta.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <button onClick={() => setEditando(conta)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium text-slate-900">
                {conta.nome} {!conta.ativa && <span className="text-xs text-slate-400">(arquivada)</span>}
              </p>
              <p className="text-xs text-slate-500">{conta.titular?.nome} · {conta.instituicao || conta.tipo}</p>
            </button>
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">
                {conta.saldoAtualCentavos != null ? formatCentavosBRL(conta.saldoAtualCentavos) : "—"}
              </p>
              <button onClick={() => alternarAtiva(conta)} className="text-xs text-brand-600 hover:underline">
                {conta.ativa ? "Arquivar" : "Reativar"}
              </button>
            </div>
          </div>
        ))}
        {contas.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-400">Nenhuma conta cadastrada.</p>}
      </div>

      {editando && <ContaFormModal conta={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
