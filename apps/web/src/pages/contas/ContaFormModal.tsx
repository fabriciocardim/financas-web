import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { useMembros } from "@/hooks/useCadastros";
import { contasApi } from "@/api/cadastros";
import type { Conta, TipoConta } from "@/types";

const TIPOS: { value: TipoConta; label: string }[] = [
  { value: "CORRENTE", label: "Conta corrente" },
  { value: "POUPANCA", label: "Poupança" },
  { value: "INVESTIMENTO", label: "Investimento" },
  { value: "PREVIDENCIA", label: "Previdência" },
  { value: "ESPECIE", label: "Espécie" },
];

export function ContaFormModal({ conta, onClose }: { conta: Conta | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: membros = [] } = useMembros();

  const [nome, setNome] = useState(conta?.nome ?? "");
  const [instituicao, setInstituicao] = useState(conta?.instituicao ?? "");
  const [tipo, setTipo] = useState<TipoConta>(conta?.tipo ?? "CORRENTE");
  const [titularId, setTitularId] = useState(conta?.titularId ?? "");
  const [liquidez, setLiquidez] = useState(conta?.liquidezUsoImediato ?? true);
  const [apareceNoPatrimonio, setApareceNoPatrimonio] = useState(conta?.apareceNoPatrimonio ?? true);
  const [saldoInicialCentavos, setSaldoInicialCentavos] = useState(conta?.saldoInicialCentavos ?? 0);
  const [saldoInicialData, setSaldoInicialData] = useState(
    conta?.saldoInicialData.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!nome.trim() || !titularId) return setErro("Preencha nome e titular");
    setSalvando(true);
    try {
      if (conta) {
        await contasApi.atualizar(conta.id, { nome, instituicao, tipo, titularId, liquidezUsoImediato: liquidez, apareceNoPatrimonio });
      } else {
        await contasApi.criar({
          nome,
          instituicao,
          tipo,
          titularId,
          liquidezUsoImediato: liquidez,
          apareceNoPatrimonio,
          saldoInicialCentavos,
          saldoInicialData: new Date(saldoInicialData).toISOString(),
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["contas"] });
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title={conta ? "Editar conta" : "Nova conta"}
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
        <label className="mb-1 block text-[12px] text-tinta-suave">Nome</label>
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
      </div>
      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Instituição</label>
        <input value={instituicao} onChange={(e) => setInstituicao(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Tipo</label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none">
            {TIPOS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Titular</label>
          <select value={titularId} onChange={(e) => setTitularId(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none">
            <option value="" disabled>
              Selecione
            </option>
            {membros.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!conta && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[12px] text-tinta-suave">Saldo inicial</label>
            <CampoValor valorCentavos={saldoInicialCentavos} onChange={setSaldoInicialCentavos} permitirNegativo />
          </div>
          <div>
            <label className="mb-1 block text-[12px] text-tinta-suave">Data do saldo</label>
            <input
              type="date"
              value={saldoInicialData}
              onChange={(e) => setSaldoInicialData(e.target.value)}
              className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
        <input type="checkbox" checked={liquidez} onChange={(e) => setLiquidez(e.target.checked)} />
        Liquidez de uso imediato
      </label>
      <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
        <input type="checkbox" checked={apareceNoPatrimonio} onChange={(e) => setApareceNoPatrimonio(e.target.checked)} />
        Aparece no saldo em contas / patrimônio
      </label>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
