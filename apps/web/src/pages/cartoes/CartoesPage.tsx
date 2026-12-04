import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useCartoes } from "@/hooks/useCadastros";
import { cartoesApi } from "@/api/cadastros";
import { formatCentavosBRL } from "@/lib/money";
import { CartaoFormModal } from "./CartaoFormModal";
import type { Cartao } from "@/types";

export function CartoesPage() {
  const queryClient = useQueryClient();
  const [incluirInativos, setIncluirInativos] = useState(false);
  const { data: cartoes = [] } = useCartoes(incluirInativos);
  const [editando, setEditando] = useState<Cartao | null | "novo">(null);

  async function alternarAtivo(cartao: Cartao) {
    if (cartao.ativo) await cartoesApi.arquivar(cartao.id);
    else await cartoesApi.reativar(cartao.id);
    queryClient.invalidateQueries({ queryKey: ["cartoes"] });
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Cartões</h1>
        <button onClick={() => setEditando("novo")} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
          + Novo cartão
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={incluirInativos} onChange={(e) => setIncluirInativos(e.target.checked)} />
        Mostrar arquivados
      </label>

      <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        {cartoes.map((cartao) => (
          <div key={cartao.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <button onClick={() => setEditando(cartao)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium text-slate-900">
                {cartao.nome} •••• {cartao.final4} {!cartao.ativo && <span className="text-xs text-slate-400">(arquivado)</span>}
              </p>
              <p className="text-xs text-slate-500">
                {cartao.titular?.nome} · fecha {cartao.diaFechamento}, vence {cartao.diaVencimento}
              </p>
            </button>
            <div className="text-right">
              {cartao.limiteCentavos != null && (
                <p className="text-sm font-semibold text-slate-900">{formatCentavosBRL(cartao.limiteCentavos)}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <Link to={`/cartoes/${cartao.id}/fatura`} className="text-xs text-brand-600 hover:underline">
                  Ver fatura
                </Link>
                <button onClick={() => alternarAtivo(cartao)} className="text-xs text-brand-600 hover:underline">
                  {cartao.ativo ? "Arquivar" : "Reativar"}
                </button>
              </div>
            </div>
          </div>
        ))}
        {cartoes.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-400">Nenhum cartão cadastrado.</p>}
      </div>

      {editando && <CartaoFormModal cartao={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
