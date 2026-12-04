import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import { useGrupos, useContas } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { api } from "@/api/client";
import { useToast } from "@/context/ToastContext";
import type { Lancamento } from "@/types";

export function EditarLancamentoModal({
  lancamento,
  onClose,
  onExcluido,
}: {
  lancamento: Lancamento;
  onClose: () => void;
  onExcluido: (apagados: Lancamento[]) => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: grupos = [] } = useGrupos();
  const { data: contas = [] } = useContas();

  const [descricao, setDescricao] = useState(lancamento.descricao);
  const [data, setData] = useState(lancamento.data.slice(0, 10));
  const [categoriaId, setCategoriaId] = useState<string | null>(lancamento.categoriaId);
  const [observacao, setObservacao] = useState(lancamento.observacao ?? "");
  const [valorExibidoCentavos, setValorExibidoCentavos] = useState(
    lancamento.tipo === "DESPESA" ? -Math.abs(lancamento.valorCentavos) : Math.abs(lancamento.valorCentavos),
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarTransferir, setMostrarTransferir] = useState(false);
  const [contaDestinoId, setContaDestinoId] = useState<string | null>(null);
  const [perna, setPerna] = useState<Lancamento | null>(null);

  const editavel = lancamento.tipo !== "PAGAMENTO_FATURA";
  const ehTransferencia = lancamento.tipo === "TRANSFERENCIA";
  const ehAjuste = lancamento.tipo === "AJUSTE";
  const temCategoria = lancamento.tipo === "RECEITA" || lancamento.tipo === "DESPESA";

  useEffect(() => {
    if (ehTransferencia && lancamento.transferenciaId) {
      api
        .get<Lancamento[]>("/lancamentos", { params: { mes: lancamento.competencia } })
        .then((r) => {
          const par = r.data.find((l) => l.transferenciaId === lancamento.transferenciaId && l.id !== lancamento.id);
          setPerna(par ?? null);
        })
        .catch(() => {});
    }
  }, [ehTransferencia, lancamento]);

  async function salvar() {
    setErro(null);
    setSalvando(true);
    try {
      if (ehTransferencia && lancamento.transferenciaId) {
        await lancamentosApi.atualizarTransferencia(lancamento.transferenciaId, {
          valorCentavos: Math.abs(valorExibidoCentavos),
          data,
          descricao,
        });
      } else {
        await lancamentosApi.atualizar(lancamento.id, {
          descricao,
          data,
          categoriaId: temCategoria ? categoriaId : null,
          observacao: observacao || null,
          valorCentavos: valorExibidoCentavos,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.mostrar("Alterações salvas");
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    const resultado = await lancamentosApi.excluir(lancamento.id);
    await queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    onExcluido(resultado.apagados);
    onClose();
  }

  async function transformarEmTransferencia() {
    if (!contaDestinoId) return;
    setSalvando(true);
    try {
      await lancamentosApi.transformarEmTransferencia(lancamento.id, contaDestinoId);
      await queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      toast.mostrar("Transformado em transferência");
      onClose();
    } catch {
      setErro("Não foi possível transformar em transferência.");
    } finally {
      setSalvando(false);
    }
  }

  if (!editavel) {
    return (
      <Modal
        title="Pagamento de fatura"
        onClose={onClose}
        footer={
          <button onClick={excluir} className="rounded-lg px-4 py-2 text-sm font-medium text-despesa hover:bg-red-50">
            Excluir
          </button>
        }
      >
        <p className="text-sm text-slate-600">{lancamento.descricao}</p>
        <p className="text-lg font-semibold text-despesa">
          {(lancamento.valorCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      title="Editar lançamento"
      onClose={onClose}
      footer={
        <>
          <button onClick={excluir} className="mr-auto rounded-lg px-4 py-2 text-sm font-medium text-despesa hover:bg-red-50">
            Excluir
          </button>
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      {ehTransferencia && perna && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          {lancamento.valorCentavos < 0 ? "Saída para" : "Entrada de"}: conta vinculada à outra perna desta
          transferência (id {perna.id.slice(0, 8)})
        </p>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Valor</label>
        <CampoValor
          valorCentavos={valorExibidoCentavos}
          onChange={setValorExibidoCentavos}
          permitirNegativo={ehAjuste}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Data</label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Descrição</label>
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {temCategoria && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Categoria</label>
          <SeletorCategoria
            grupos={grupos}
            value={categoriaId}
            onChange={setCategoriaId}
            tipo={lancamento.tipo === "RECEITA" ? "RENDA" : "DESPESA"}
          />
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Observação</label>
        <input
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {temCategoria && lancamento.contaId && (
        <div className="border-t border-slate-100 pt-3">
          {!mostrarTransferir ? (
            <button
              onClick={() => setMostrarTransferir(true)}
              className="text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              Transformar em transferência
            </button>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-500">Conta destino</label>
              <select
                value={contaDestinoId ?? ""}
                onChange={(e) => setContaDestinoId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="" disabled>
                  Selecione
                </option>
                {contas.filter((c) => c.id !== lancamento.contaId).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
              <button
                onClick={transformarEmTransferencia}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                Confirmar
              </button>
            </div>
          )}
        </div>
      )}

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
