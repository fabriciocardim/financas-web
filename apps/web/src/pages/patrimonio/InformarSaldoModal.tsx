import { useState } from "react";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { patrimonioApi } from "@/api/patrimonio";
import type { ContaComSaldo } from "@/types";

export function InformarSaldoModal({
  item,
  mes,
  onClose,
}: {
  item: ContaComSaldo;
  mes: string;
  onClose: () => void;
}) {
  const [saldoRealCentavos, setSaldoRealCentavos] = useState(item.saldoCentavos);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    setSalvando(true);
    try {
      await patrimonioApi.informarSaldo(item.conta.id, mes, saldoRealCentavos);
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title={`Informar saldo real — ${item.conta.nome}`}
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
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-500">
        Se o valor informado for diferente do saldo calculado, um lançamento de ajuste é criado automaticamente.
      </p>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Saldo real</label>
        <CampoValor valorCentavos={saldoRealCentavos} onChange={setSaldoRealCentavos} permitirNegativo />
      </div>
      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
