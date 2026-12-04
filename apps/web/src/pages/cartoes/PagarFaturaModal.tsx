import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { useContas } from "@/hooks/useCadastros";
import { faturasApi } from "@/api/faturas";
import { useToast } from "@/context/ToastContext";
import type { Cartao } from "@/types";

export function PagarFaturaModal({
  cartao,
  competencia,
  totalCentavos,
  onClose,
}: {
  cartao: Cartao;
  competencia: string;
  totalCentavos: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: contas = [] } = useContas();

  const [contaId, setContaId] = useState(cartao.contaPagamentoId);
  const [valorCentavos, setValorCentavos] = useState(totalCentavos);
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!contaId) return setErro("Selecione a conta");
    if (valorCentavos <= 0) return setErro("Informe o valor");

    setSalvando(true);
    try {
      await faturasApi.pagar(cartao.id, competencia, { contaId, valorCentavos, data });
      await queryClient.invalidateQueries({ queryKey: ["faturas"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.mostrar("Fatura paga");
      onClose();
    } catch {
      setErro("Não foi possível pagar a fatura. Ela pode já ter sido paga.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title="Pagar fatura"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Pagar"}
          </button>
        </>
      }
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Valor</label>
        <CampoValor valorCentavos={valorCentavos} onChange={setValorCentavos} autoFocus />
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
          <label className="mb-1 block text-xs font-medium text-slate-500">Conta de pagamento</label>
          <select
            value={contaId}
            onChange={(e) => setContaId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
      </div>
      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
