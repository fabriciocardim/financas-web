import { useState } from "react";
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
        <h1 className="font-serif text-xl italic text-tinta">Cartões</h1>
        <button onClick={() => setEditando("novo")} className="bg-ledger-500 px-3 py-2 text-[13px] font-medium text-papel-alto hover:bg-ledger-600">
          + Novo cartão
        </button>
      </div>

      <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
        <input type="checkbox" checked={incluirInativos} onChange={(e) => setIncluirInativos(e.target.checked)} />
        Mostrar arquivados
      </label>

      <div className="divide-y divide-linha border border-linha bg-papel-alto">
        {cartoes.map((cartao) => (
          <div key={cartao.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <button onClick={() => setEditando(cartao)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-serif text-[15px] text-tinta">
                {cartao.nome} •••• {cartao.final4} {!cartao.ativo && <span className="text-[11px] text-tinta-suave">(arquivado)</span>}
              </p>
              <p className="text-[12px] text-tinta-suave">
                {cartao.titular?.nome} · fecha {cartao.diaFechamento}, vence {cartao.diaVencimento}
              </p>
            </button>
            <div className="text-right">
              {cartao.limiteCentavos != null && (
                <p className="cifra text-[14px] text-tinta">{formatCentavosBRL(cartao.limiteCentavos)}</p>
              )}
              <button onClick={() => alternarAtivo(cartao)} className="text-[12px] text-ledger-600 hover:underline">
                {cartao.ativo ? "Arquivar" : "Reativar"}
              </button>
            </div>
          </div>
        ))}
        {cartoes.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-tinta-suave">Nenhum cartão cadastrado.</p>}
      </div>

      {editando && <CartaoFormModal cartao={editando === "novo" ? null : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
