import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SeletorMes } from "@/components/SeletorMes";
import { formatCentavosBRL } from "@/lib/money";
import { mesAtualIso } from "@/lib/competencia";
import { patrimonioApi } from "@/api/patrimonio";
import { AtivoFormModal } from "./AtivoFormModal";
import { InformarSaldoModal } from "./InformarSaldoModal";
import type { Ativo, ContaComSaldo, GrupoPorTitular } from "@/types";

const NOME_TIPO_ATIVO: Record<string, string> = {
  IMOVEL: "Imóvel",
  VEICULO: "Veículo",
  BEM_MOVEL: "Bem móvel",
  OUTRO: "Outro",
};

export function PatrimonioPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mes, setMes] = useState(searchParams.get("mes") ?? mesAtualIso());

  useEffect(() => {
    if (searchParams.get("mes")) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [modalAtivo, setModalAtivo] = useState<Ativo | "novo" | null>(null);
  const [modalSaldo, setModalSaldo] = useState<ContaComSaldo | null>(null);

  const { data: resumo, isLoading } = useQuery({
    queryKey: ["patrimonio-resumo", mes],
    queryFn: () => patrimonioApi.resumo(mes),
  });

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ["patrimonio-resumo"] });
  }

  async function alternarConferida(item: ContaComSaldo) {
    if (item.conferida) await patrimonioApi.desfazerConfirmacao(item.conta.id, mes);
    else await patrimonioApi.confirmar(item.conta.id, mes);
    invalidar();
  }

  if (isLoading || !resumo) {
    return <p className="p-6 text-sm text-slate-400">Carregando…</p>;
  }

  const totalContasInvestimentos =
    [...resumo.contasPorTitular, ...resumo.investimentosPorTitular]
      .flatMap((g) => g.itens)
      .reduce((acc, i) => acc + i.saldoCentavos, 0);
  const totalBens = resumo.bens.reduce((acc, b) => acc + b.valorCentavos, 0);

  function renderGrupo(grupo: GrupoPorTitular) {
    return (
      <div key={grupo.titularId} className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">{grupo.titularNome}</h3>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {grupo.itens.map((item) => (
            <div key={item.conta.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{item.conta.nome}</p>
                {item.divergenciaCentavos != null && item.divergenciaCentavos !== 0 && (
                  <p className="text-xs text-despesa">
                    Divergência de {formatCentavosBRL(item.divergenciaCentavos)} em relação ao mês anterior
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm font-medium text-slate-900">{formatCentavosBRL(item.saldoCentavos)}</span>
                {item.conferida ? (
                  <button
                    onClick={() => alternarConferida(item)}
                    className="whitespace-nowrap text-xs font-medium text-brand-600 hover:underline"
                  >
                    Desfazer
                  </button>
                ) : (
                  <div className="flex flex-col items-end gap-0.5">
                    <button
                      onClick={() => alternarConferida(item)}
                      className="whitespace-nowrap text-xs font-medium text-brand-600 hover:underline"
                    >
                      Confirmar saldo
                    </button>
                    <button
                      onClick={() => setModalSaldo(item)}
                      className="whitespace-nowrap text-xs font-medium text-slate-400 hover:underline"
                    >
                      Informar saldo real
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Patrimônio</h1>
      </div>

      <div className="sticky top-0 z-10 -mx-4 bg-slate-50 px-4 pb-3 pt-1 sm:static sm:mx-0 sm:px-0">
        <SeletorMes mes={mes} onChange={setMes} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Patrimônio líquido</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{formatCentavosBRL(resumo.patrimonioLiquido)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Contas e investimentos</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{formatCentavosBRL(totalContasInvestimentos)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Bens</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{formatCentavosBRL(totalBens)}</p>
        </div>
      </div>

      {resumo.contasPorTitular.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Contas</h2>
          {resumo.contasPorTitular.map(renderGrupo)}
        </div>
      )}

      {resumo.investimentosPorTitular.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Investimentos</h2>
          {resumo.investimentosPorTitular.map(renderGrupo)}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Bens</h2>
          <button onClick={() => setModalAtivo("novo")} className="text-sm font-medium text-brand-600 hover:underline">
            + Novo bem
          </button>
        </div>
        {resumo.bens.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400">
            Nenhum bem cadastrado.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {resumo.bens.map(({ ativo, valorCentavos }) => (
              <button
                key={ativo.id}
                onClick={() => setModalAtivo(ativo)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{ativo.nome}</p>
                  <p className="text-xs text-slate-400">{NOME_TIPO_ATIVO[ativo.tipo] ?? ativo.tipo}</p>
                </div>
                <span className="shrink-0 text-sm font-medium text-slate-900">{formatCentavosBRL(valorCentavos)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {resumo.passivos.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">Passivos</h2>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {resumo.passivos.map((p) => (
              <button
                key={p.cartaoId}
                onClick={() => navigate(`/cartoes/fatura/${p.cartaoId}`)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-900">
                  {p.cartaoNome} · Fatura {p.competencia}
                </span>
                <span className="text-sm font-medium text-despesa">{formatCentavosBRL(p.totalCentavos)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {modalAtivo && (
        <AtivoFormModal ativo={modalAtivo === "novo" ? null : modalAtivo} mes={mes} onClose={() => setModalAtivo(null)} />
      )}
      {modalSaldo && (
        <InformarSaldoModal
          item={modalSaldo}
          mes={mes}
          onClose={() => {
            setModalSaldo(null);
            invalidar();
          }}
        />
      )}
    </div>
  );
}
