import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { useContas } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { useToast } from "@/context/ToastContext";

export function TransferenciaModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: contas = [] } = useContas();

  const [origemContaId, setOrigemContaId] = useState<string | null>(null);
  const [destinoContaId, setDestinoContaId] = useState<string | null>(null);
  const [valorCentavos, setValorCentavos] = useState(0);
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!origemContaId || !destinoContaId) return setErro("Selecione as duas contas");
    if (origemContaId === destinoContaId) return setErro("As contas devem ser diferentes");
    if (valorCentavos === 0) return setErro("Informe o valor");

    setSalvando(true);
    try {
      await lancamentosApi.criarTransferencia({
        origemContaId,
        destinoContaId,
        valorCentavos: Math.abs(valorCentavos),
        data,
      });
      await queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      toast.mostrar("Transferência registrada");
      onClose();
    } catch {
      setErro("Não foi possível registrar a transferência.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title="Transferência entre contas"
      onClose={onClose}
      footer={
        <>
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
      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">De</label>
        <select
          value={origemContaId ?? ""}
          onChange={(e) => setOrigemContaId(e.target.value)}
          className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
        >
          <option value="" disabled>
            Selecione
          </option>
          {contas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Para</label>
        <select
          value={destinoContaId ?? ""}
          onChange={(e) => setDestinoContaId(e.target.value)}
          className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
        >
          <option value="" disabled>
            Selecione
          </option>
          {contas.filter((c) => c.id !== origemContaId).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Valor</label>
          <CampoValor valorCentavos={valorCentavos} onChange={setValorCentavos} />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Data</label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
          />
        </div>
      </div>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
