import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
        <h1 className="font-serif text-xl italic text-tinta">Contas</h1>
        <button onClick={() => setEditando("novo")} className="bg-ledger-500 px-3 py-2 text-[13px] font-medium text-papel-alto hover:bg-ledger-600">
          + Nova conta
        </button>
      </div>

      <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
        <input type="checkbox" checked={incluirInativas} onChange={(e) => setIncluirInativas(e.target.checked)} />
        Mostrar arquivadas
      </label>

      <div className="divide-y divide-linha border border-linha bg-papel-alto">
        {contas.map((conta) => (
          <div key={conta.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <button onClick={() => setEditando(conta)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-serif text-[15px] text-tinta">
                {conta.nome} {!conta.ativa && <span className="text-[11px] text-tinta-suave">(arquivada)</span>}
              </p>
              <p className="text-[12px] text-tinta-suave">{conta.titular?.nome} · {conta.instituicao || conta.tipo}</p>
            </button>
            <div className="text-right">
              <p className="cifra text-[14px] text-tinta">
                {conta.saldoAtualCentavos != null ? formatCentavosBRL(conta.saldoAtualCentavos) : "—"}
              </p>
              <button onClick={() => alternarAtiva(conta)} className="text-[12px] text-ledger-600 hover:underline">
                {conta.ativa ? "Arquivar" : "Reativar"}
              </button>
            </div>
          </div>
        ))}
        {contas.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-tinta-suave">Nenhuma conta cadastrada.</p>}
      </div>

      {editando && <ContaFormModal conta={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
