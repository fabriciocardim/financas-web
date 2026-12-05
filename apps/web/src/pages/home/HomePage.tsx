import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  painelInicioApi,
  type DestinoChecklist,
  type PainelInicio,
  type PrevisaoMes,
  type ResultadoDoMes,
  type SaldoEmContas,
} from "@/api/painel-inicio";
import { formatCentavosBRL } from "@/lib/money";
import { mesAtualIso, nomeMes } from "@/lib/competencia";
import { useAuth } from "@/context/AuthContext";
import {
  IconeAlerta,
  IconeChevronBaixo,
  IconeChevronDireita,
  IconeCirculo,
  IconeCirculoCheck,
  IconeMenos,
  IconeSetaBaixo,
  IconeSetaCima,
} from "@/components/Icones";
import { NovoLancamentoModal } from "../lancamentos/NovoLancamentoModal";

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

function rotaDoDestino(destino: DestinoChecklist): string {
  if (destino.tipo === "FATURAS") return `/cartoes/fatura/${destino.cartaoId}?competencia=${destino.competencia}`;
  if (destino.tipo === "LANCAMENTOS") return `/lancamentos?mes=${destino.mes}${destino.somenteSemCategoria ? "&semCategoria=1" : ""}`;
  return `/patrimonio?mes=${destino.mes}`;
}

const FOCO_ANEL = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2";
const FOCO_LINHA = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500";
// Card inteiro clicável via link "esticado" no título: o nome acessível fica curto (só o título).
const CARD = "relative rounded-xl p-5 shadow-sm ring-1 transition-colors motion-reduce:transition-none focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2";
const LINK_ESTICADO = "after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none";
const BOTAO_PRIMARIO = clsx("min-h-11 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700", FOCO_ANEL);

function ValorRotulado({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div>
      <p className="text-xs text-slate-600">{rotulo}</p>
      <p className="text-sm font-medium tabular-nums text-slate-900">{formatCentavosBRL(valor)}</p>
    </div>
  );
}

function SetaDeComparacao({ diferenca }: { diferenca: number }) {
  const className = "mt-px h-3.5 w-3.5";
  if (diferenca > 0) return <IconeSetaCima className={className} />;
  if (diferenca < 0) return <IconeSetaBaixo className={className} />;
  return <IconeMenos className={className} />;
}

function ResultadoCard({ resultado }: { resultado: ResultadoDoMes }) {
  const comparacao = resultado.comparacao;
  return (
    <section className={clsx(CARD, "bg-brand-50 ring-brand-100 hover:bg-brand-100/60")}>
      <h2 className="text-xs font-medium text-slate-600">
        <Link to={`/lancamentos?mes=${resultado.mes}`} className={LINK_ESTICADO}>
          Resultado de {nomeDoMes(resultado.mes)}
        </Link>
      </h2>
      <p className={clsx("mt-1 text-2xl font-semibold tabular-nums", resultado.saldoCentavos < 0 ? "text-despesa" : "text-receita")}>
        {formatCentavosBRL(resultado.saldoCentavos)}
      </p>
      <div className="mt-2 flex gap-6">
        <ValorRotulado rotulo="Receita" valor={resultado.receitaCentavos} />
        <ValorRotulado rotulo="Despesa" valor={resultado.despesaCentavos} />
      </div>
      {comparacao && (
        <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
          <li className="flex items-start gap-1">
            <SetaDeComparacao diferenca={comparacao.diferencaReceitaCentavos} />
            {fraseDeComparacao("Receita", comparacao.diferencaReceitaCentavos, comparacao.mesAnterior)}
          </li>
          <li className="flex items-start gap-1">
            <SetaDeComparacao diferenca={comparacao.diferencaDespesaCentavos} />
            {fraseDeComparacao("Despesa", comparacao.diferencaDespesaCentavos, comparacao.mesAnterior)}
          </li>
        </ul>
      )}
    </section>
  );
}

function SaldoEmContasCard({ saldo }: { saldo: SaldoEmContas }) {
  return (
    <section className={clsx(CARD, "bg-emerald-50 ring-emerald-100 hover:bg-emerald-100/60")}>
      <h2 className="text-xs font-medium text-slate-600">
        <Link to="/patrimonio" className={LINK_ESTICADO}>
          Saldo em contas
        </Link>
      </h2>
      <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{formatCentavosBRL(saldo.valorCentavos)}</p>
      {saldo.atualizadoAte && <p className="mt-1 text-xs text-slate-600">atualizado até {formatarDiaMes(saldo.atualizadoAte)}</p>}
    </section>
  );
}

function PrevisaoCard({ previsao }: { previsao: PrevisaoMes }) {
  return (
    <section className={clsx(CARD, "bg-amber-50 ring-amber-100 hover:bg-amber-100/60")}>
      <h2 className="text-xs font-medium text-slate-600">
        <Link to="/orcamento" className={LINK_ESTICADO}>
          Orçamento de {nomeDoMes(previsao.mes)}
        </Link>
      </h2>
      <div className="mt-2 flex gap-6">
        <ValorRotulado rotulo="Receita prevista" valor={previsao.receitaPrevistaCentavos} />
        <ValorRotulado rotulo="Despesa prevista" valor={previsao.despesaPrevistaCentavos} />
      </div>
      <div className="mt-2">
        <ValorRotulado rotulo="Faturas de cartão importadas (já na despesa)" valor={previsao.faturasImportadasCentavos} />
      </div>
      {previsao.saldoProjetadoCentavos != null && (
        <div className="mt-2">
          <ValorRotulado
            rotulo={`Saldo previsto no fim do mês: ${previsao.saldoProjetadoCentavos >= 0 ? "positivo" : "negativo"}`}
            valor={previsao.saldoProjetadoCentavos}
          />
        </div>
      )}
      {previsao.saldoAteODia20Centavos != null && (
        <div className="mt-2">
          <ValorRotulado rotulo="Saldo previsto até o dia 20 (sem a receita do mês)" valor={previsao.saldoAteODia20Centavos} />
        </div>
      )}
    </section>
  );
}

function ChecklistDeFechamento({ painel }: { painel: PainelInicio }) {
  const [aberto, setAberto] = useState(true);
  const { feitas, total, itens } = painel.checklist;
  const mes = nomeDoMes(painel.mesReferencia);

  return (
    <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
      {total > 0 && (
        <>
          <h2>
            <button
              onClick={() => setAberto((v) => !v)}
              aria-expanded={aberto}
              aria-controls="checklist-fechamento"
              className={clsx("flex min-h-14 w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50", FOCO_LINHA)}
            >
              <span className="text-sm font-semibold text-slate-900">
                {feitas === total ? `Fechamento de ${mes} concluído` : `Fechamento de ${mes}`}
              </span>
              <span className="flex items-center gap-3">
                {feitas < total && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-700">
                    {feitas} de {total}
                  </span>
                )}
                <IconeChevronBaixo
                  className={clsx("h-5 w-5 text-slate-500 transition-transform motion-reduce:transition-none", aberto && "rotate-180")}
                />
              </span>
            </button>
          </h2>
          {aberto && (
            <ul id="checklist-fechamento" className="divide-y divide-slate-100 border-t border-slate-100">
              {itens.map((item, i) => (
                <li key={i}>
                  <Link
                    to={rotaDoDestino(item.destino)}
                    className={clsx("flex min-h-12 w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50", FOCO_LINHA)}
                  >
                    {item.feito ? <IconeCirculoCheck className="text-brand-600" /> : <IconeCirculo className="text-slate-500" />}
                    <span className={clsx("min-w-0 flex-1 break-words text-sm", item.feito ? "text-slate-600" : "font-medium text-slate-900")}>
                      <span className="sr-only">{item.feito ? "Concluído: " : "Pendente: "}</span>
                      {item.rotulo}
                    </span>
                    <IconeChevronDireita className="text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {painel.mostrarLembreteBackup && (
        <Link
          to="/backup"
          className={clsx("flex min-h-12 items-center gap-3 px-5 py-3 hover:bg-amber-50", FOCO_LINHA, total > 0 && "border-t border-slate-100")}
        >
          <IconeAlerta className="h-5 w-5 text-amber-600" />
          <span className="min-w-0 flex-1 text-sm text-slate-700">
            Faz mais de 7 dias que você não faz backup. <span className="font-medium text-brand-700">Exportar agora</span>
          </span>
          <IconeChevronDireita className="text-slate-400" />
        </Link>
      )}
    </section>
  );
}

function Esqueleto() {
  const bloco = "animate-pulse rounded-xl bg-slate-200/70 motion-reduce:animate-none";
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Carregando o painel…</span>
      <div className={clsx(bloco, "h-40")} />
      <div className={clsx(bloco, "h-24")} />
      <div className={clsx(bloco, "h-48")} />
      <div className={clsx(bloco, "h-14")} />
    </div>
  );
}

function ErroAoCarregar({ onTentarDeNovo, tentando }: { onTentarDeNovo: () => void; tentando: boolean }) {
  return (
    <div role="alert" className="rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-red-100">
      <IconeAlerta className="mx-auto h-6 w-6 text-despesa" />
      <p className="mt-2 text-sm font-semibold text-slate-900">Não foi possível carregar o painel</p>
      <p className="mt-1 text-sm text-slate-600">Verifique sua conexão e tente de novo. Seus dados não foram afetados.</p>
      <button onClick={onTentarDeNovo} disabled={tentando} className={clsx("mt-4 disabled:opacity-60", BOTAO_PRIMARIO)}>
        {tentando ? "Tentando…" : "Tentar de novo"}
      </button>
    </div>
  );
}

function NadaParaMostrar() {
  const [modalNovo, setModalNovo] = useState(false);
  const link = clsx("rounded font-medium text-brand-700 hover:underline", FOCO_ANEL);
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
      <h2 className="text-sm font-semibold text-slate-900">Nada para mostrar ainda</h2>
      <p className="mt-1 text-sm text-slate-600">
        A Início mostra o fechamento do mês anterior. Importe um extrato ou uma fatura, ou lance um gasto para começar.
      </p>
      <button onClick={() => setModalNovo(true)} className={clsx("mt-4", BOTAO_PRIMARIO)}>
        + Novo lançamento
      </button>
      <div className="mt-3 flex justify-center gap-4 text-sm">
        <Link to="/importacao/extrato" className={link}>
          Importar extrato
        </Link>
        <Link to="/importacao/fatura" className={link}>
          Importar fatura
        </Link>
      </div>
      {modalNovo && <NovoLancamentoModal mesAtual={mesAtualIso()} onClose={() => setModalNovo(false)} />}
    </div>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const { data: painel, isError, isFetching, refetch } = useQuery({ queryKey: ["painel-inicio"], queryFn: painelInicioApi.obter });

  function conteudo() {
    if (!painel) return isError ? <ErroAoCarregar onTentarDeNovo={() => refetch()} tentando={isFetching} /> : <Esqueleto />;
    const nadaParaMostrar = !painel.resultado && !painel.saldo && !painel.previsao;
    return (
      <>
        {nadaParaMostrar && <NadaParaMostrar />}
        {painel.resultado && <ResultadoCard resultado={painel.resultado} />}
        {painel.saldo && <SaldoEmContasCard saldo={painel.saldo} />}
        {painel.previsao && <PrevisaoCard previsao={painel.previsao} />}
        {(painel.checklist.total > 0 || painel.mostrarLembreteBackup) && <ChecklistDeFechamento painel={painel} />}
      </>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <h1 className="text-lg font-semibold text-slate-900">Olá, {user?.nome}</h1>
      {conteudo()}
    </div>
  );
}
