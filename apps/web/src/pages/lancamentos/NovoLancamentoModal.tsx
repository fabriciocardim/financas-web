import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import { useGrupos, useContas, useCartoes } from "@/hooks/useCadastros";
import { lancamentosApi } from "@/api/lancamentos";
import { useToast } from "@/context/ToastContext";

export function NovoLancamentoModal({
  onClose,
  mesAtual,
  cartaoIdInicial,
}: {
  onClose: () => void;
  mesAtual: string;
  cartaoIdInicial?: string;
}) {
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
  const [usaCartao, setUsaCartao] = useState(Boolean(cartaoIdInicial));
  const [contaId, setContaId] = useState<string | null>(null);
  const [cartaoId, setCartaoId] = useState<string | null>(cartaoIdInicial ?? null);
  const [numeroParcelas, setNumeroParcelas] = useState("1");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (cartaoIdInicial) return;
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
  }, [cartaoIdInicial]);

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
          <label className="mb-1 block text-xs font-medium text-slate-500">Tipo</label>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {(["DESPESA", "RECEITA"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTipo(t);
                  setCategoriaId(null);
                }}
                className={clsx(
                  "flex-1 rounded-md py-1.5 text-xs font-medium transition",
                  tipo === t ? "bg-white shadow-sm" : "text-slate-500",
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
        <label className="mb-1 block text-xs font-medium text-slate-500">Descrição</label>
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Ex: Supermercado"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Categoria</label>
        <SeletorCategoria
          grupos={grupos}
          value={categoriaId}
          onChange={setCategoriaId}
          tipo={tipo === "RECEITA" ? "RENDA" : "DESPESA"}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Conta ou cartão</label>
        {!cartaoIdInicial && (
          <div className="mb-2 flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              onClick={() => setUsaCartao(false)}
              className={clsx("flex-1 rounded-md py-1.5 text-xs font-medium", !usaCartao ? "bg-white shadow-sm" : "text-slate-500")}
            >
              Conta
            </button>
            <button
              onClick={() => setUsaCartao(true)}
              className={clsx("flex-1 rounded-md py-1.5 text-xs font-medium", usaCartao ? "bg-white shadow-sm" : "text-slate-500")}
            >
              Cartão
            </button>
          </div>
        )}
        {!usaCartao ? (
          <select
            value={contaId ?? ""}
            onChange={(e) => setContaId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              <label className="mb-1 block text-xs font-medium text-slate-500">Número de parcelas</label>
              <input
                type="number"
                min={1}
                value={numeroParcelas}
                onChange={(e) => setNumeroParcelas(e.target.value)}
                className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </>
        )}
      </div>

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
