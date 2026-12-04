import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { useMembros, useContas } from "@/hooks/useCadastros";
import { cartoesApi } from "@/api/cadastros";
import type { Cartao } from "@/types";

export function CartaoFormModal({ cartao, onClose }: { cartao: Cartao | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: membros = [] } = useMembros();
  const { data: contas = [] } = useContas();

  const [nome, setNome] = useState(cartao?.nome ?? "");
  const [bandeira, setBandeira] = useState(cartao?.bandeira ?? "");
  const [final4, setFinal4] = useState(cartao?.final4 ?? "");
  const [titularId, setTitularId] = useState(cartao?.titularId ?? "");
  const [diaFechamento, setDiaFechamento] = useState(String(cartao?.diaFechamento ?? 1));
  const [diaVencimento, setDiaVencimento] = useState(String(cartao?.diaVencimento ?? 10));
  const [contaPagamentoId, setContaPagamentoId] = useState(cartao?.contaPagamentoId ?? "");
  const [limiteCentavos, setLimiteCentavos] = useState(cartao?.limiteCentavos ?? 0);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!nome.trim() || !titularId || !contaPagamentoId) return setErro("Preencha nome, titular e conta de pagamento");
    if (!/^\d{4}$/.test(final4)) return setErro("Os 4 últimos dígitos devem ter exatamente 4 números");
    setSalvando(true);
    try {
      const data = {
        nome,
        bandeira,
        final4,
        titularId,
        diaFechamento: Number(diaFechamento),
        diaVencimento: Number(diaVencimento),
        contaPagamentoId,
        limiteCentavos,
      };
      if (cartao) await cartoesApi.atualizar(cartao.id, data);
      else await cartoesApi.criar(data);
      await queryClient.invalidateQueries({ queryKey: ["cartoes"] });
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title={cartao ? "Editar cartão" : "Novo cartão"}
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
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Nome</label>
          <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Bandeira</label>
          <input value={bandeira} onChange={(e) => setBandeira(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Final (4 dígitos)</label>
          <input value={final4} onChange={(e) => setFinal4(e.target.value)} maxLength={4} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Fecha dia</label>
          <input type="number" min={1} max={31} value={diaFechamento} onChange={(e) => setDiaFechamento(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-tinta-suave">Vence dia</label>
          <input type="number" min={1} max={31} value={diaVencimento} onChange={(e) => setDiaVencimento(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none" />
        </div>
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

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Conta de pagamento</label>
        <select value={contaPagamentoId} onChange={(e) => setContaPagamentoId(e.target.value)} className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none">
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
        <label className="mb-1 block text-[12px] text-tinta-suave">Limite</label>
        <CampoValor valorCentavos={limiteCentavos ?? 0} onChange={setLimiteCentavos} />
      </div>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
