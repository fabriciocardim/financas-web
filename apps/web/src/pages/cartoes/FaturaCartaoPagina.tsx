import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import clsx from "clsx";
import { faturasApi } from "@/api/faturas";
import { formatCentavosBRL } from "@/lib/money";
import type { Cartao, Lancamento, ResumoFatura, StatusFatura } from "@/types";

const STATUS_LABEL: Record<StatusFatura, string> = { ABERTA: "Aberta", FECHADA: "Fechada", PAGA: "Paga" };
const STATUS_CLASSES: Record<StatusFatura, string> = {
  ABERTA: "bg-slate-100 text-slate-600",
  FECHADA: "bg-amber-100 text-amber-700",
  PAGA: "bg-emerald-100 text-emerald-700",
};

function formatarData(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

/** Uma página do pager: resumo (sticky no desktop) + lista de compras de um cartão numa competência. */
export function FaturaCartaoPagina({
  cartao,
  competencia,
  onNovaCompra,
  onPagarFatura,
  onCompraClick,
  onEditarCartao,
}: {
  cartao: Cartao;
  competencia: string;
  onNovaCompra: () => void;
  onPagarFatura: (resumo: ResumoFatura) => void;
  onCompraClick: (lancamento: Lancamento) => void;
  onEditarCartao: () => void;
}) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["faturas", cartao.id, competencia],
    queryFn: () => faturasApi.fatura(cartao.id, competencia),
  });

  const resumo = data?.resumo;
  const lancamentos = data?.lancamentos ?? [];
  const semLancamento = data?.semLancamento ?? false;
  const [confirmandoAusencia, setConfirmandoAusencia] = useState(false);

  async function confirmarAusencia() {
    setConfirmandoAusencia(true);
    try {
      await faturasApi.confirmarSemLancamento(cartao.id, competencia);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["faturas", cartao.id, competencia] }),
        queryClient.invalidateQueries({ queryKey: ["painel-inicio"] }),
      ]);
    } finally {
      setConfirmandoAusencia(false);
    }
  }

  async function desfazerAusencia() {
    setConfirmandoAusencia(true);
    try {
      await faturasApi.desfazerSemLancamento(cartao.id, competencia);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["faturas", cartao.id, competencia] }),
        queryClient.invalidateQueries({ queryKey: ["painel-inicio"] }),
      ]);
    } finally {
      setConfirmandoAusencia(false);
    }
  }

  return (
    <>
      <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:sticky sm:top-16">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-medium text-slate-900">
            {cartao.nome} •••• {cartao.final4}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={onEditarCartao} className="text-xs font-medium text-brand-600 hover:underline">
              Editar
            </button>
            {resumo && (
              <span className={clsx("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLASSES[resumo.status])}>
                {STATUS_LABEL[resumo.status]}
              </span>
            )}
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-500">Total da fatura</p>
        <p className="text-2xl font-semibold text-slate-900">{resumo ? formatCentavosBRL(resumo.totalCentavos) : "—"}</p>
        {resumo && (
          <p className="mt-1 text-xs text-slate-500">
            Fecha em {formatarData(resumo.fechamento)} · Vence em {formatarData(resumo.vencimento)}
          </p>
        )}
        {resumo?.status && resumo.status !== "PAGA" ? (
          <button
            onClick={() => onPagarFatura(resumo)}
            className="mt-3 w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Pagar fatura
          </button>
        ) : resumo ? (
          <div className="mt-3 w-full rounded-lg bg-emerald-50 px-4 py-2 text-center text-sm font-medium text-emerald-700">
            Fatura paga
          </div>
        ) : null}
      </div>

      <div className="min-w-0 space-y-2 pt-3 sm:pt-0">
        <div className="flex items-center justify-between px-1">
          <p className="text-sm font-medium text-slate-700">
            Lançamentos da fatura{lancamentos.length > 0 ? ` (${lancamentos.length})` : ""}
          </p>
          <button onClick={onNovaCompra} className="text-xs font-medium text-brand-600 hover:underline">
            + Nova compra
          </button>
        </div>

        {lancamentos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center">
            {semLancamento ? (
              <>
                <p className="text-sm font-medium text-emerald-700">Nenhum lançamento neste mês confirmado</p>
                <button
                  type="button"
                  onClick={desfazerAusencia}
                  disabled={confirmandoAusencia}
                  className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-700 hover:underline disabled:opacity-50"
                >
                  Desfazer confirmação
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-500">Nenhuma compra nesta fatura.</p>
                <button
                  type="button"
                  onClick={confirmarAusencia}
                  disabled={confirmandoAusencia}
                  className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {confirmandoAusencia ? "Confirmando..." : "Informar que não houve lançamentos"}
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
            {lancamentos.map((l) => (
              <button
                key={l.id}
                onClick={() => onCompraClick(l)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{l.descricao}</p>
                  <p className="truncate text-xs text-slate-500">
                    {new Date(l.data).toLocaleDateString("pt-BR")} · {l.categoria?.nome ?? "Sem categoria"}
                    {l.parcelaNumero && l.parcelaTotal ? ` · ${l.parcelaNumero}/${l.parcelaTotal}` : ""}
                  </p>
                </div>
                <span
                  className={clsx(
                    "whitespace-nowrap text-sm font-semibold",
                    l.valorCentavos < 0 ? "text-despesa" : "text-receita",
                  )}
                >
                  {formatCentavosBRL(l.valorCentavos)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
