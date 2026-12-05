import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { painelInicioApi, type DestinoChecklist, type PrevisaoMes, type ResultadoDoMes, type SaldoEmContas } from "@/api/painel-inicio";
import { formatCentavosBRL } from "@/lib/money";
import { nomeMes } from "@/lib/competencia";
import { useAuth } from "@/context/AuthContext";

function nomeDoMes(competencia: string): string {
  return nomeMes(competencia).split(" ")[0].toLowerCase();
}

const CENTAVOS_POR_MIL = 100_000;
const CENTAVOS_POR_MILHAO = 100_000_000;

function abreviarValor(centavos: number): string {
  const abs = Math.abs(centavos);
  if (abs < CENTAVOS_POR_MIL - 5_000) return formatCentavosBRL(abs);
  if (abs < CENTAVOS_POR_MILHAO - 5_000_000) {
    const decimos = Math.trunc((abs + 5_000) / 10_000);
    return `R$ ${decimos % 10 === 0 ? decimos / 10 : `${Math.trunc(decimos / 10)},${decimos % 10}`} mil`;
  }
  const decimos = Math.trunc((abs + 5_000_000) / 10_000_000);
  return `R$ ${decimos % 10 === 0 ? decimos / 10 : `${Math.trunc(decimos / 10)},${decimos % 10}`} mi`;
}

function fraseDeComparacao(rotulo: string, diferenca: number, mesAnterior: string): string {
  const nome = nomeDoMes(mesAnterior);
  if (diferenca > 0) return `${rotulo} ${abreviarValor(diferenca)} a mais que em ${nome}`;
  if (diferenca < 0) return `${rotulo} ${abreviarValor(diferenca)} a menos que em ${nome}`;
  return `${rotulo} igual à de ${nome}`;
}

function formatarDiaMes(dataIso: string): string {
  const [, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}`;
}

function ResultadoCard({ resultado, onClick }: { resultado: ResultadoDoMes; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl bg-brand-50 p-5 text-left shadow-sm ring-1 ring-brand-100 hover:bg-brand-100/60">
      <p className="text-xs text-slate-500">Resultado de {nomeDoMes(resultado.mes)}</p>
      <p className={clsx("mt-1 text-2xl font-semibold", resultado.saldoCentavos < 0 ? "text-despesa" : "text-receita")}>
        {formatCentavosBRL(resultado.saldoCentavos)}
      </p>
      <div className="mt-2 flex gap-6">
        <div>
          <p className="text-xs text-slate-500">Receita</p>
          <p className="text-sm font-medium text-slate-900">{formatCentavosBRL(resultado.receitaCentavos)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Despesa</p>
          <p className="text-sm font-medium text-slate-900">{formatCentavosBRL(resultado.despesaCentavos)}</p>
        </div>
      </div>
      {resultado.comparacao && (
        <div className="mt-2 space-y-0.5">
          <p className="text-xs text-slate-500">
            {resultado.comparacao.diferencaReceitaCentavos > 0 ? "↑ " : resultado.comparacao.diferencaReceitaCentavos < 0 ? "↓ " : "— "}
            {fraseDeComparacao("Receita", resultado.comparacao.diferencaReceitaCentavos, resultado.comparacao.mesAnterior)}
          </p>
          <p className="text-xs text-slate-500">
            {resultado.comparacao.diferencaDespesaCentavos > 0 ? "↑ " : resultado.comparacao.diferencaDespesaCentavos < 0 ? "↓ " : "— "}
            {fraseDeComparacao("Despesa", resultado.comparacao.diferencaDespesaCentavos, resultado.comparacao.mesAnterior)}
          </p>
        </div>
      )}
    </button>
  );
}

function SaldoEmContasCard({ saldo, onClick }: { saldo: SaldoEmContas; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl bg-emerald-50 p-5 text-left shadow-sm ring-1 ring-emerald-100 hover:bg-emerald-100/60">
      <p className="text-xs text-slate-500">Saldo em contas</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{formatCentavosBRL(saldo.valorCentavos)}</p>
      {saldo.atualizadoAte && <p className="mt-1 text-xs text-slate-500">atualizado até {formatarDiaMes(saldo.atualizadoAte)}</p>}
    </button>
  );
}

function ValorRotulado({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{rotulo}</p>
      <p className="text-sm font-medium text-slate-900">{formatCentavosBRL(valor)}</p>
    </div>
  );
}

function PrevisaoCard({ previsao, onClick }: { previsao: PrevisaoMes; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl bg-amber-50 p-5 text-left shadow-sm ring-1 ring-amber-100 hover:bg-amber-100/60">
      <p className="text-xs text-slate-500">Orçamento de {nomeDoMes(previsao.mes)}</p>
      <div className="mt-2 flex gap-6">
        <ValorRotulado rotulo="Receita prevista" valor={previsao.receitaPrevistaCentavos} />
        <ValorRotulado rotulo="Despesa prevista" valor={previsao.despesaPrevistaCentavos} />
      </div>
      <div className="mt-2">
        <ValorRotulado rotulo="Faturas de cartão importadas (já na despesa)" valor={previsao.faturasImportadasCentavos} />
      </div>
      {previsao.saldoProjetadoCentavos != null && (
        <div className="mt-2">
          <p className="text-xs text-slate-500">
            Saldo previsto no fim do mês: {previsao.saldoProjetadoCentavos >= 0 ? "positivo" : "negativo"}
          </p>
          <p className="text-sm font-medium text-slate-900">{formatCentavosBRL(previsao.saldoProjetadoCentavos)}</p>
        </div>
      )}
      {previsao.saldoAteODia20Centavos != null && (
        <div className="mt-2">
          <p className="text-xs text-slate-500">Saldo previsto até o dia 20 (sem a receita do mês)</p>
          <p className="text-sm font-medium text-slate-900">{formatCentavosBRL(previsao.saldoAteODia20Centavos)}</p>
        </div>
      )}
    </button>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: painel } = useQuery({ queryKey: ["painel-inicio"], queryFn: painelInicioApi.obter });
  const [checklistAberto, setChecklistAberto] = useState(true);

  function irPara(destino: DestinoChecklist) {
    if (destino.tipo === "FATURAS") navigate(`/cartoes/fatura/${destino.cartaoId}?competencia=${destino.competencia}`);
    else if (destino.tipo === "LANCAMENTOS")
      navigate(`/lancamentos?mes=${destino.mes}${destino.somenteSemCategoria ? "&semCategoria=1" : ""}`);
    else navigate(`/patrimonio?mes=${destino.mes}`);
  }

  if (!painel) return null;

  const nadaParaMostrar = !painel.resultado && !painel.saldo && !painel.previsao;
  const temChecklist = painel.checklist.total > 0 || painel.mostrarLembreteBackup;

  return (
    <div className="space-y-4 pb-10">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Olá, {user?.nome}</h1>
      </div>

      {nadaParaMostrar && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Nada para mostrar ainda</p>
          <p className="mt-1 text-sm text-slate-500">
            Importe um extrato ou uma fatura, ou lance um gasto. A Início mostra o fechamento do mês anterior.
          </p>
          <button
            onClick={() => navigate("/lancamentos")}
            className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + Novo lançamento
          </button>
        </div>
      )}

      {painel.resultado && <ResultadoCard resultado={painel.resultado} onClick={() => navigate(`/lancamentos?mes=${painel.resultado!.mes}`)} />}
      {painel.saldo && <SaldoEmContasCard saldo={painel.saldo} onClick={() => navigate("/patrimonio")} />}
      {painel.previsao && <PrevisaoCard previsao={painel.previsao} onClick={() => navigate("/orcamento")} />}

      {temChecklist && (
        <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
          {painel.checklist.total > 0 && (
            <>
              <button
                onClick={() => setChecklistAberto((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <span className="text-sm font-semibold text-slate-900">
                  {painel.checklist.feitas === painel.checklist.total
                    ? `Fechamento de ${nomeDoMes(painel.mesReferencia)} concluído`
                    : `Fechamento de ${nomeDoMes(painel.mesReferencia)}: ${painel.checklist.feitas} de ${painel.checklist.total}`}
                </span>
                <span className={clsx("text-slate-400 transition-transform", checklistAberto && "rotate-180")}>⌄</span>
              </button>
              {checklistAberto && (
                <div className="divide-y divide-slate-100 border-t border-slate-100 pb-1">
                  {painel.checklist.itens.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => irPara(item.destino)}
                      className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-slate-50"
                    >
                      <span className={clsx("text-base", item.feito ? "text-brand-600" : "text-slate-300")}>{item.feito ? "●" : "○"}</span>
                      <span className={clsx("text-sm", item.feito ? "text-slate-500" : "text-slate-900")}>{item.rotulo}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {painel.mostrarLembreteBackup && (
            <button
              onClick={() => navigate("/backup")}
              className={clsx(
                "flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-amber-50",
                painel.checklist.total > 0 && "border-t border-slate-100",
              )}
            >
              <span className="text-base text-amber-600">⚠</span>
              <span className="text-sm text-slate-600">Faz tempo que você não faz backup. Toque para exportar.</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
