import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SeletorMes } from "@/components/SeletorMes";
import { useContas } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { dashboardApi } from "@/api/dashboard";
import { contasApi } from "@/api/cadastros";
import { formatCentavosBRL } from "@/lib/money";
import { agruparPorDia, formatarDiaCabecalho, totalMesDeConta, totalPeriodo, valorExibido } from "@/lib/lancamentoCalc";
import { mesAtualIso } from "@/lib/competencia";
import { useToast } from "@/context/ToastContext";
import { NovoLancamentoModal } from "./NovoLancamentoModal";
import { EditarLancamentoModal } from "./EditarLancamentoModal";
import { TransferenciaModal } from "./TransferenciaModal";
import type { Lancamento } from "@/types";
import clsx from "clsx";

export function LancamentosPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: contas = [] } = useContas();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mes, setMes] = useState<string | null>(searchParams.get("mes"));
  const [somenteSemCategoria, setSomenteSemCategoria] = useState(searchParams.get("semCategoria") === "1");
  const [contaId, setContaId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [modalNovo, setModalNovo] = useState(false);
  const [modalTransferencia, setModalTransferencia] = useState(false);
  const [editando, setEditando] = useState<Lancamento | null>(null);

  useEffect(() => {
    if (searchParams.get("mes")) {
      setSearchParams({}, { replace: true });
      return;
    }
    lancamentosApi.mesInicial().then(setMes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mesAtivo = mes ?? mesAtualIso();

  const { data: lancamentosDaApi = [] } = useQuery({
    queryKey: ["lancamentos", mesAtivo, contaId, busca],
    queryFn: () => lancamentosApi.listar({ mes: mesAtivo, contaId: contaId ?? undefined, busca: busca || undefined }),
    enabled: mes !== null,
  });
  const lancamentos = somenteSemCategoria
    ? lancamentosDaApi.filter((l) => !l.categoria && !l.cartao && (l.tipo === "RECEITA" || l.tipo === "DESPESA"))
    : lancamentosDaApi;

  const { data: saldoEmContas } = useQuery({
    queryKey: ["dashboard", "saldo-em-contas", mesAtivo],
    queryFn: () => dashboardApi.saldoEmContas(mesAtivo),
    enabled: !contaId,
  });

  const { data: saldoDaConta } = useQuery({
    queryKey: ["contas", "saldo", contaId, mesAtivo],
    queryFn: () => contasApi.saldoAte(contaId!, mesAtivo),
    enabled: Boolean(contaId),
  });

  const dias = agruparPorDia(lancamentos);
  const totalCard = contaId ? totalPeriodo(lancamentos) : totalMesDeConta(lancamentos);

  function desfazerExclusao(apagados: Lancamento[]) {
    toast.mostrar(apagados.length > 1 ? '"Transferência" excluída (2 lados)' : `"${apagados[0].descricao}" excluído`, {
      acaoLabel: "Desfazer",
      onAcao: async () => {
        await lancamentosApi.restaurar(apagados);
        queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      },
    });
  }

  if (mes === null) return null;

  return (
    <div className="space-y-4 pb-20">
      <div className="sticky top-0 z-10 -mx-4 bg-slate-50 px-4 pb-2 pt-1 sm:-mx-6 sm:px-6">
        <SeletorMes mes={mesAtivo} onChange={setMes} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs text-slate-500">{contaId ? "Saldo acumulado" : "Total do mês"}</p>
          <p className={clsx("text-lg font-semibold", totalCard < 0 ? "text-despesa" : "text-receita")}>
            {formatCentavosBRL(totalCard)}
          </p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs text-slate-500">{contaId ? "Saldo da conta" : "Saldo em contas"}</p>
          <p className="text-lg font-semibold text-slate-900">
            {contaId
              ? saldoDaConta !== undefined
                ? formatCentavosBRL(saldoDaConta)
                : "—"
              : saldoEmContas != null
                ? formatCentavosBRL(saldoEmContas)
                : "—"}
          </p>
        </div>
      </div>

      {somenteSemCategoria && (
        <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
          <span>Mostrando só lançamentos sem categoria</span>
          <button onClick={() => setSomenteSemCategoria(false)} className="font-medium underline">
            Limpar filtro
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar lançamentos…"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={contaId ?? ""}
          onChange={(e) => setContaId(e.target.value || null)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">Todas as contas</option>
          {contas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      {dias.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
          Nenhum lançamento neste mês.
        </div>
      )}

      {dias.map(({ dia, itens }) => (
        <div key={dia}>
          <div className="mb-1 flex items-center justify-between px-1 text-xs font-medium text-slate-500">
            <span>{formatarDiaCabecalho(dia)}</span>
            <span className={totalPeriodo(itens) < 0 ? "text-despesa" : "text-receita"}>
              {formatCentavosBRL(totalPeriodo(itens))}
            </span>
          </div>
          <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
            {itens.map((l) => (
              <button
                key={l.id}
                onClick={() => setEditando(l)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{l.descricao}</p>
                  <p className="truncate text-xs text-slate-500">
                    {l.conta?.nome ?? l.cartao?.nome ?? "—"} ·{" "}
                    <span className={!l.categoria && (l.tipo === "RECEITA" || l.tipo === "DESPESA") ? "text-despesa" : undefined}>
                      {l.categoria?.nome ?? (l.tipo === "RECEITA" || l.tipo === "DESPESA" ? "Sem categoria" : "—")}
                    </span>
                  </p>
                </div>
                <span
                  className={clsx(
                    "whitespace-nowrap text-sm font-semibold",
                    valorExibido(l) < 0 ? "text-despesa" : "text-receita",
                  )}
                >
                  {formatCentavosBRL(valorExibido(l))}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}

      <div className="fixed bottom-20 right-4 flex flex-col gap-2 sm:bottom-6">
        <button
          onClick={() => setModalTransferencia(true)}
          className="rounded-full bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
        >
          ⇄ Transferência
        </button>
        <button
          onClick={() => setModalNovo(true)}
          className="rounded-full bg-brand-600 px-5 py-3 text-sm font-medium text-white shadow-lg hover:bg-brand-700"
        >
          + Novo lançamento
        </button>
      </div>

      {modalNovo && <NovoLancamentoModal mesAtual={mesAtivo} onClose={() => setModalNovo(false)} />}
      {modalTransferencia && <TransferenciaModal onClose={() => setModalTransferencia(false)} />}
      {editando && (
        <EditarLancamentoModal
          lancamento={editando}
          onClose={() => setEditando(null)}
          onExcluido={desfazerExclusao}
        />
      )}
    </div>
  );
}
