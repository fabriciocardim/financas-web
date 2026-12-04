import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { SeletorMes } from "@/components/SeletorMes";
import { useCartoes } from "@/hooks/useCadastros";
import { faturasApi } from "@/api/faturas";
import { lancamentosApi } from "@/api/lancamentos";
import { formatCentavosBRL } from "@/lib/money";
import { useToast } from "@/context/ToastContext";
import { NovoLancamentoModal } from "../lancamentos/NovoLancamentoModal";
import { EditarLancamentoModal } from "../lancamentos/EditarLancamentoModal";
import { PagarFaturaModal } from "./PagarFaturaModal";
import type { Lancamento, StatusFatura } from "@/types";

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

export function CartaoFaturaPage() {
  const { id } = useParams<{ id: string }>();
  const cartaoId = id!;
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: cartoes = [] } = useCartoes(true);
  const cartao = cartoes.find((c) => c.id === cartaoId);

  const [competencia, setCompetencia] = useState<string | null>(null);
  const [modalNovo, setModalNovo] = useState(false);
  const [modalPagar, setModalPagar] = useState(false);
  const [editando, setEditando] = useState<Lancamento | null>(null);

  useEffect(() => {
    faturasApi.competenciaAtual(cartaoId).then(setCompetencia);
  }, [cartaoId]);

  const { data } = useQuery({
    queryKey: ["faturas", cartaoId, competencia],
    queryFn: () => faturasApi.fatura(cartaoId, competencia!),
    enabled: competencia !== null,
  });

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ["faturas"] });
  }

  function desfazerExclusao(apagados: Lancamento[]) {
    toast.mostrar(`"${apagados[0].descricao}" excluído`, {
      acaoLabel: "Desfazer",
      onAcao: async () => {
        await lancamentosApi.restaurar(apagados);
        invalidar();
      },
    });
  }

  if (!cartao || competencia === null) return null;

  const resumo = data?.resumo;
  const lancamentos = data?.lancamentos ?? [];

  return (
    <div className="space-y-4 pb-24">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">
          {cartao.nome} •••• {cartao.final4}
        </h1>
        <p className="text-sm text-slate-500">{cartao.titular?.nome}</p>
      </div>

      <div className="sticky top-0 z-10 -mx-4 bg-slate-50 px-4 pb-2 pt-1 sm:-mx-6 sm:px-6">
        <SeletorMes mes={competencia} onChange={setCompetencia} />
      </div>

      {resumo && (
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Total da fatura</p>
            <span className={clsx("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLASSES[resumo.status])}>
              {STATUS_LABEL[resumo.status]}
            </span>
          </div>
          <p className="text-2xl font-semibold text-slate-900">{formatCentavosBRL(resumo.totalCentavos)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Fecha em {formatarData(resumo.fechamento)} · Vence em {formatarData(resumo.vencimento)}
          </p>
          {resumo.status !== "PAGA" && (
            <button
              onClick={() => setModalPagar(true)}
              className="mt-3 w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Pagar fatura
            </button>
          )}
        </div>
      )}

      {lancamentos.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
          Nenhuma compra nesta fatura.
        </div>
      )}

      <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        {lancamentos.map((l) => (
          <button
            key={l.id}
            onClick={() => setEditando(l)}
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

      <div className="fixed bottom-20 right-4 sm:bottom-6">
        <button
          onClick={() => setModalNovo(true)}
          className="rounded-full bg-brand-600 px-5 py-3 text-sm font-medium text-white shadow-lg hover:bg-brand-700"
        >
          + Nova compra
        </button>
      </div>

      {modalNovo && (
        <NovoLancamentoModal
          mesAtual={competencia}
          cartaoIdInicial={cartaoId}
          onClose={() => {
            setModalNovo(false);
            invalidar();
          }}
        />
      )}
      {modalPagar && resumo && (
        <PagarFaturaModal
          cartao={cartao}
          competencia={competencia}
          totalCentavos={resumo.totalCentavos}
          onClose={() => {
            setModalPagar(false);
            invalidar();
          }}
        />
      )}
      {editando && (
        <EditarLancamentoModal
          lancamento={editando}
          onClose={() => {
            setEditando(null);
            invalidar();
          }}
          onExcluido={desfazerExclusao}
        />
      )}
    </div>
  );
}
