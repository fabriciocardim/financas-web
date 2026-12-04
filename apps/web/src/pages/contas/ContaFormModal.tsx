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
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Nome</label>
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Instituição</label>
        <input value={instituicao} onChange={(e) => setInstituicao(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Tipo</label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {TIPOS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Titular</label>
          <select value={titularId} onChange={(e) => setTitularId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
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
            <label className="mb-1 block text-xs font-medium text-slate-500">Saldo inicial</label>
            <CampoValor valorCentavos={saldoInicialCentavos} onChange={setSaldoInicialCentavos} permitirNegativo />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Data do saldo</label>
            <input
              type="date"
              value={saldoInicialData}
              onChange={(e) => setSaldoInicialData(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={liquidez} onChange={(e) => setLiquidez(e.target.checked)} />
        Liquidez de uso imediato
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={apareceNoPatrimonio} onChange={(e) => setApareceNoPatrimonio(e.target.checked)} />
        Aparece no saldo em contas / patrimônio
      </label>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
