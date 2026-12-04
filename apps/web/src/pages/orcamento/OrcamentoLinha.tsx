import { useState } from "react";
import clsx from "clsx";
import { CampoValor } from "@/components/CampoValor";
import { formatCentavosBRL } from "@/lib/money";
import { estaAjustado } from "@/lib/orcamentoCalc";
import { orcamentoApi } from "@/api/orcamento";
import type { Categoria } from "@/types";

export function OrcamentoLinha({
  categoria,
  ano,
  aba,
  valorAtual,
  padrao,
  realizado,
  media,
  onSalvo,
}: {
  categoria: Categoria;
  ano: number;
  aba: number; // 0 = Padrão, 1-12 = mês
  valorAtual: number;
  padrao: number | null;
  realizado?: number;
  media?: number | null;
  onSalvo: () => void;
}) {
  const [salvo, setSalvo] = useState(false);
  const [valorLocal, setValorLocal] = useState(valorAtual);
  const ajustado = aba > 0 && estaAjustado(valorLocal, padrao);

  async function commit(centavos: number) {
    if (centavos === valorAtual) return;
    if (aba === 0) {
      await orcamentoApi.definirPadrao(ano, categoria.id, centavos);
    } else {
      await orcamentoApi.definirMes(ano, categoria.id, aba, centavos);
    }
    setSalvo(true);
    setTimeout(() => setSalvo(false), 1500);
    onSalvo();
  }

  async function restaurarPadrao() {
    await orcamentoApi.restaurarPadrao(ano, categoria.id, aba);
    onSalvo();
  }

  async function usarMedia() {
    if (media == null) return;
    setValorLocal(media);
    await commit(media);
  }

  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-slate-800">{categoria.nome}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {ajustado && <span className="font-medium text-amber-600">Ajustado</span>}
          {ajustado && (
            <button onClick={restaurarPadrao} className="text-brand-600 hover:underline">
              Restaurar padrão
            </button>
          )}
          {aba > 0 && realizado !== undefined && realizado > 0 && (
            <span className="text-slate-400">Realizado {formatCentavosBRL(realizado)}</span>
          )}
          {media != null && media !== valorLocal && (
            <button onClick={usarMedia} className="text-slate-500 hover:text-brand-600">
              Média: {formatCentavosBRL(media)} · Usar
            </button>
          )}
        </div>
      </div>
      <div className="flex w-32 items-center gap-1">
        <CampoValor
          key={`${categoria.id}-${aba}`}
          valorCentavos={valorAtual}
          onChange={setValorLocal}
          onCommit={commit}
          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <span className={clsx("w-4 text-xs transition-opacity", salvo ? "opacity-100 text-receita" : "opacity-0")}>
          ✓
        </span>
      </div>
    </div>
  );
}
