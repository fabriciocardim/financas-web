import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { SeletorMes } from "@/components/SeletorMes";
import { useCartoes } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { mesAtualIso } from "@/lib/competencia";
import { useToast } from "@/context/ToastContext";
import { NovoLancamentoModal } from "../lancamentos/NovoLancamentoModal";
import { EditarLancamentoModal } from "../lancamentos/EditarLancamentoModal";
import { PagarFaturaModal } from "./PagarFaturaModal";
import { FaturaCartaoPagina } from "./FaturaCartaoPagina";
import { CartaoFormModal } from "./CartaoFormModal";
import type { Cartao, Lancamento, ResumoFatura } from "@/types";

export function CartaoFaturaPage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: cartoes = [] } = useCartoes();

  const pagerRef = useRef<HTMLDivElement>(null);
  const paginaAtualRef = useRef(0);
  const [paginaAtual, setPaginaAtual] = useState(0);
  const [competencia, setCompetencia] = useState(searchParams.get("competencia") ?? mesAtualIso());

  useEffect(() => {
    if (searchParams.get("competencia")) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [modalNovoCartao, setModalNovoCartao] = useState<Cartao | null>(null);
  const [modalPagar, setModalPagar] = useState<{ cartao: Cartao; resumo: ResumoFatura } | null>(null);
  const [editando, setEditando] = useState<Lancamento | null>(null);
  const [modalCartao, setModalCartao] = useState<Cartao | "novo" | null>(null);
  const [posicionado, setPosicionado] = useState(false);

  const indiceInicial = useMemo(() => {
    const i = cartoes.findIndex((c) => c.id === id);
    return i >= 0 ? i : 0;
  }, [cartoes, id]);

  useEffect(() => {
    paginaAtualRef.current = paginaAtual;
  }, [paginaAtual]);

  useEffect(() => {
    if (posicionado || cartoes.length === 0) return;
    setPaginaAtual(indiceInicial);
    const pager = pagerRef.current;
    if (pager) pager.scrollLeft = indiceInicial * pager.clientWidth;
    setPosicionado(true);
  }, [cartoes.length, indiceInicial, posicionado]);

  function irParaPagina(i: number) {
    setPaginaAtual(i);
    pagerRef.current?.scrollTo({ left: i * pagerRef.current.clientWidth, behavior: "smooth" });
  }

  function aoRolar() {
    const pager = pagerRef.current;
    if (!pager || pager.clientWidth === 0) return;
    const i = Math.round(pager.scrollLeft / pager.clientWidth);
    if (i !== paginaAtual && i >= 0 && i < cartoes.length) setPaginaAtual(i);
  }

  useEffect(() => {
    let larguraAnterior = window.innerWidth;
    function aoRedimensionar() {
      const mudouBreakpoint = (larguraAnterior < 640) !== (window.innerWidth < 640);
      larguraAnterior = window.innerWidth;
      if (mudouBreakpoint) irParaPagina(paginaAtualRef.current);
    }
    window.addEventListener("resize", aoRedimensionar);
    return () => window.removeEventListener("resize", aoRedimensionar);
  }, []);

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

  if (cartoes.length === 0) {
    return (
      <div className="space-y-3 rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
        <p>Cadastre um cartão para ver faturas.</p>
        <button
          onClick={() => setModalCartao("novo")}
          className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          + Novo cartão
        </button>
        {modalCartao && (
          <CartaoFormModal cartao={modalCartao === "novo" ? null : modalCartao} onClose={() => setModalCartao(null)} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1 pb-10">
      <div className="hidden items-center justify-between sm:flex">
        <h1 className="text-lg font-semibold text-slate-900">Faturas de cartão</h1>
        <div className="flex items-center gap-4">
          <Link to={`/importacao/fatura?cartaoId=${cartoes[paginaAtual]?.id ?? ""}`} className="text-sm font-medium text-brand-600 hover:underline">
            Importar fatura
          </Link>
          <button onClick={() => setModalCartao("novo")} className="text-sm font-medium text-brand-600 hover:underline">
            + Novo cartão
          </button>
        </div>
      </div>

      <div className="scrollbar-hide -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-2 pt-1 sm:-mx-6 sm:px-6">
        {cartoes.map((c, i) => (
          <button
            key={c.id}
            onClick={() => irParaPagina(i)}
            className={clsx(
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition",
              i === paginaAtual ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200",
            )}
          >
            {c.nome} •••• {c.final4}
          </button>
        ))}
        <button
          onClick={() => setModalCartao("novo")}
          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-brand-600 ring-1 ring-slate-200 sm:hidden"
        >
          + Novo
        </button>
      </div>

      <div className="sticky top-0 z-10 -mx-4 bg-slate-50 px-4 pb-3 pt-1 sm:-mx-6 sm:px-6">
        <SeletorMes mes={competencia} onChange={setCompetencia} />
      </div>

      <div
        ref={pagerRef}
        onScroll={aoRolar}
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
      >
        {cartoes.map((cartao) => (
          <div
            key={cartao.id}
            className="w-full shrink-0 snap-start pb-4 sm:grid sm:grid-cols-[300px_1fr] sm:items-start sm:gap-4"
          >
            <FaturaCartaoPagina
              cartao={cartao}
              competencia={competencia}
              onNovaCompra={() => setModalNovoCartao(cartao)}
              onPagarFatura={(resumo) => setModalPagar({ cartao, resumo })}
              onCompraClick={setEditando}
              onEditarCartao={() => setModalCartao(cartao)}
            />
          </div>
        ))}
      </div>

      {cartoes.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-1 sm:hidden">
          {cartoes.map((c, i) => (
            <span
              key={c.id}
              className={clsx(
                "h-1.5 rounded-full transition-all",
                i === paginaAtual ? "w-4 bg-brand-600" : "w-1.5 bg-slate-300",
              )}
            />
          ))}
        </div>
      )}

      {modalNovoCartao && (
        <NovoLancamentoModal
          mesAtual={competencia}
          cartaoIdInicial={modalNovoCartao.id}
          onClose={() => {
            setModalNovoCartao(null);
            invalidar();
          }}
        />
      )}
      {modalPagar && (
        <PagarFaturaModal
          cartao={modalPagar.cartao}
          competencia={competencia}
          totalCentavos={modalPagar.resumo.totalCentavos}
          onClose={() => {
            setModalPagar(null);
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
      {modalCartao && (
        <CartaoFormModal
          cartao={modalCartao === "novo" ? null : modalCartao}
          onClose={() => {
            setModalCartao(null);
            invalidar();
          }}
        />
      )}
    </div>
  );
}
