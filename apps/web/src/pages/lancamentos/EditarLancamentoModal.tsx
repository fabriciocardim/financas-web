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
          <button onClick={excluir} className="px-4 py-2 text-[13px] font-medium text-despesa hover:underline">
            Excluir
          </button>
        }
      >
        <p className="text-[13px] text-tinta-suave">{lancamento.descricao}</p>
        <p className="cifra text-xl text-despesa">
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
          <button onClick={excluir} className="mr-auto px-4 py-2 text-[13px] font-medium text-despesa hover:underline">
            Excluir
          </button>
          <button onClick={onClose} className="px-4 py-2 text-[13px] text-tinta-suave hover:text-tinta">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="bg-ledger-500 px-4 py-2 text-[13px] font-medium text-papel-alto hover:bg-ledger-600 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      {ehTransferencia && perna && (
        <p className="border border-linha bg-papel px-3 py-2 text-[12px] text-tinta-suave">
          {lancamento.valorCentavos < 0 ? "Saída para" : "Entrada de"}: conta vinculada à outra perna desta
          transferência (id {perna.id.slice(0, 8)})
        </p>
      )}

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Valor</label>
        <CampoValor
          valorCentavos={valorExibidoCentavos}
          onChange={setValorExibidoCentavos}
          permitirNegativo={ehAjuste}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Data</label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Descrição</label>
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
          />
        </div>
      </div>

      {temCategoria && (
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Categoria</label>
          <SeletorCategoria
            grupos={grupos}
            value={categoriaId}
            onChange={setCategoriaId}
            tipo={lancamento.tipo === "RECEITA" ? "RENDA" : "DESPESA"}
          />
        </div>
      )}

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Observação</label>
        <input
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
        />
      </div>

      {temCategoria && lancamento.contaId && (
        <div className="border-t border-linha pt-3">
          {!mostrarTransferir ? (
            <button
              onClick={() => setMostrarTransferir(true)}
              className="text-[13px] font-medium text-ledger-600 underline underline-offset-2 hover:text-ledger-700"
            >
              Transformar em transferência
            </button>
          ) : (
            <div className="space-y-2">
              <label className="block text-[12px] text-tinta-suave">Conta destino</label>
              <select
                value={contaDestinoId ?? ""}
                onChange={(e) => setContaDestinoId(e.target.value)}
                className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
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
                className="bg-tinta px-3 py-1.5 text-[12px] font-medium text-papel-alto"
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
