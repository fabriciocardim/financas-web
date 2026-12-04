import { useEffect, useState } from "react";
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

  const [mes, setMes] = useState<string | null>(null);
  const [contaId, setContaId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [modalNovo, setModalNovo] = useState(false);
  const [modalTransferencia, setModalTransferencia] = useState(false);
  const [editando, setEditando] = useState<Lancamento | null>(null);

  useEffect(() => {
    lancamentosApi.mesInicial().then(setMes);
  }, []);

  const mesAtivo = mes ?? mesAtualIso();

  const { data: lancamentos = [] } = useQuery({
    queryKey: ["lancamentos", mesAtivo, contaId, busca],
    queryFn: () => lancamentosApi.listar({ mes: mesAtivo, contaId: contaId ?? undefined, busca: busca || undefined }),
    enabled: mes !== null,
  });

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
    <div className="space-y-5 pb-20">
      <div className="sticky top-0 z-10 -mx-4 bg-papel px-4 pb-3 pt-1 sm:-mx-8 sm:px-8">
        <SeletorMes mes={mesAtivo} onChange={setMes} />
      </div>

      <div className="grid grid-cols-2 border border-linha">
        <div className="border-r border-linha p-4">
          <p className="text-[12px] text-tinta-suave">{contaId ? "Saldo acumulado" : "Total do mês"}</p>
          <p className={clsx("cifra mt-1 text-xl", totalCard < 0 ? "text-despesa" : "text-receita")}>
            {formatCentavosBRL(totalCard)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-tinta-suave">{contaId ? "Saldo da conta" : "Saldo em contas"}</p>
          <p className="cifra mt-1 text-xl text-tinta">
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

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar lançamentos…"
          className="flex-1 border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
        />
        <select
          value={contaId ?? ""}
          onChange={(e) => setContaId(e.target.value || null)}
          className="border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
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
        <div className="border border-dashed border-linha p-10 text-center text-[13px] text-tinta-suave">
          Nenhum lançamento neste mês.
        </div>
      )}

      {dias.map(({ dia, itens }) => (
        <div key={dia}>
          <div className="mb-1 flex items-center justify-between px-1 text-[12px] text-tinta-suave">
            <span className="cifra">{formatarDiaCabecalho(dia)}</span>
            <span className={clsx("cifra", totalPeriodo(itens) < 0 ? "text-despesa" : "text-receita")}>
              {formatCentavosBRL(totalPeriodo(itens))}
            </span>
          </div>
          <div className="divide-y divide-linha border border-linha bg-papel-alto">
            {itens.map((l) => (
              <button
                key={l.id}
                onClick={() => setEditando(l)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ledger-50/40"
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-[15px] text-tinta">{l.descricao}</p>
                  <p className="truncate text-[12px] text-tinta-suave">
                    {l.conta?.nome ?? l.cartao?.nome ?? "—"} ·{" "}
                    <span className={!l.categoria && (l.tipo === "RECEITA" || l.tipo === "DESPESA") ? "text-despesa" : undefined}>
                      {l.categoria?.nome ?? (l.tipo === "RECEITA" || l.tipo === "DESPESA" ? "Sem categoria" : "—")}
                    </span>
                  </p>
                </div>
                <span
                  className={clsx(
                    "cifra whitespace-nowrap text-[14px]",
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
          className="border border-linha bg-papel-alto px-4 py-3 text-[13px] text-tinta hover:bg-ledger-50"
        >
          ⇄ Transferência
        </button>
        <button
          onClick={() => setModalNovo(true)}
          className="bg-ledger-500 px-5 py-3 text-[13px] font-medium text-papel-alto hover:bg-ledger-600"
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
