import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import { useGrupos, useContas, useCartoes } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { useToast } from "@/context/ToastContext";

export function NovoLancamentoModal({ onClose, mesAtual }: { onClose: () => void; mesAtual: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: grupos = [] } = useGrupos();
  const { data: contas = [] } = useContas();
  const { data: cartoes = [] } = useCartoes();

  const [valorCentavos, setValorCentavos] = useState(0);
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [tipo, setTipo] = useState<"DESPESA" | "RECEITA">("DESPESA");
  const [descricao, setDescricao] = useState("");
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [usaCartao, setUsaCartao] = useState(false);
  const [contaId, setContaId] = useState<string | null>(null);
  const [cartaoId, setCartaoId] = useState<string | null>(null);
  const [numeroParcelas, setNumeroParcelas] = useState("1");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    lancamentosApi.ultimo().then((ultimo) => {
      if (!ultimo) return;
      if (ultimo.cartaoId) {
        setUsaCartao(true);
        setCartaoId(ultimo.cartaoId);
      } else if (ultimo.contaId) {
        setUsaCartao(false);
        setContaId(ultimo.contaId);
      }
    });
  }, []);

  useEffect(() => {
    if (!usaCartao && !contaId && contas.length > 0) setContaId(contas[0].id);
    if (usaCartao && !cartaoId && cartoes.length > 0) setCartaoId(cartoes[0].id);
  }, [usaCartao, contas, cartoes, contaId, cartaoId]);

  async function salvar() {
    setErro(null);
    if (!descricao.trim()) return setErro("Informe a descrição");
    if (!categoriaId) return setErro("Selecione a categoria");
    if (valorCentavos === 0) return setErro("Informe o valor");
    if (usaCartao && !cartaoId) return setErro("Selecione o cartão");
    if (!usaCartao && !contaId) return setErro("Selecione a conta");

    setSalvando(true);
    try {
      await lancamentosApi.criar({
        data,
        descricao: descricao.trim(),
        valorCentavos,
        tipo,
        categoriaId,
        contaId: usaCartao ? null : contaId,
        cartaoId: usaCartao ? cartaoId : null,
        numeroParcelas: usaCartao ? Number(numeroParcelas) || 1 : 1,
      });
      await queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.mostrar("Lançamento salvo");
      onClose();
    } catch {
      setErro("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      title="Novo lançamento"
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
        <label className="mb-1 block text-[12px] text-tinta-suave">Valor</label>
        <CampoValor valorCentavos={valorCentavos} onChange={setValorCentavos} autoFocus />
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
          <label className="mb-1 block text-[12px] text-tinta-suave">Tipo</label>
          <div className="flex gap-1 border border-linha bg-papel p-1">
            {(["DESPESA", "RECEITA"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTipo(t);
                  setCategoriaId(null);
                }}
                className={clsx(
                  "flex-1 py-1.5 text-[12px] font-medium transition",
                  tipo === t ? "bg-papel-alto" : "text-tinta-suave",
                  tipo === t && t === "DESPESA" && "text-despesa",
                  tipo === t && t === "RECEITA" && "text-receita",
                )}
              >
                {t === "DESPESA" ? "Despesa" : "Receita"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Descrição</label>
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
          placeholder="Ex: Supermercado"
        />
      </div>

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Categoria</label>
        <SeletorCategoria
          grupos={grupos}
          value={categoriaId}
          onChange={setCategoriaId}
          tipo={tipo === "RECEITA" ? "RENDA" : "DESPESA"}
        />
      </div>

      <div>
        <label className="mb-1 block text-[12px] text-tinta-suave">Conta ou cartão</label>
        <div className="mb-2 flex gap-1 border border-linha bg-papel p-1">
          <button
            onClick={() => setUsaCartao(false)}
            className={clsx("flex-1 py-1.5 text-[12px] font-medium", !usaCartao ? "bg-papel-alto text-tinta" : "text-tinta-suave")}
          >
            Conta
          </button>
          <button
            onClick={() => setUsaCartao(true)}
            className={clsx("flex-1 py-1.5 text-[12px] font-medium", usaCartao ? "bg-papel-alto text-tinta" : "text-tinta-suave")}
          >
            Cartão
          </button>
        </div>
        {!usaCartao ? (
          <select
            value={contaId ?? ""}
            onChange={(e) => setContaId(e.target.value)}
            className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
          >
            <option value="" disabled>
              Selecione a conta
            </option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        ) : (
          <>
            <select
              value={cartaoId ?? ""}
              onChange={(e) => setCartaoId(e.target.value)}
              className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
            >
              <option value="" disabled>
                Selecione o cartão
              </option>
              {cartoes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            <div className="mt-2">
              <label className="mb-1 block text-[12px] text-tinta-suave">Número de parcelas</label>
              <input
                type="number"
                min={1}
                value={numeroParcelas}
                onChange={(e) => setNumeroParcelas(e.target.value)}
                className="w-24 border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
              />
            </div>
          </>
        )}
      </div>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
