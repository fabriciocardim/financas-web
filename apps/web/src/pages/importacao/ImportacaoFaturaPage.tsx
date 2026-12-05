import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useCartoes, useGrupos } from "@/hooks/useCadastros";
import { importacaoFaturaApi } from "@/api/importacaoFatura";
import { useToast } from "@/context/ToastContext";
import { formatCentavosBRL } from "@/lib/money";
import { nomeMes } from "@/lib/competencia";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import type { FaturaLida, ItemPreviewFatura } from "@/types";

interface ItemEditavel {
  preview: ItemPreviewFatura;
  incluida: boolean;
  categoriaId: string | null;
}

function paraEditavel(itens: ItemPreviewFatura[]): ItemEditavel[] {
  return itens.map((preview) => ({ preview, incluida: preview.incluida, categoriaId: preview.categoriaInicial }));
}

type Passo =
  | { tipo: "idle" }
  | { tipo: "senha_necessaria"; arquivo: File; mensagemErro?: string }
  | { tipo: "ja_importada" }
  | {
      tipo: "preview";
      fatura: FaturaLida;
      competencia: string;
      itens: ItemEditavel[];
      avisos: string[];
      hashArquivo: string;
      arquivoNome: string;
      textoCsv: string | null;
    }
  | { tipo: "concluido"; importados: number; competencia: string };

export function ImportacaoFaturaPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: cartoes = [] } = useCartoes();
  const { data: grupos = [] } = useGrupos();

  const [cartaoId, setCartaoId] = useState(params.get("cartaoId") ?? "");
  const [passo, setPasso] = useState<Passo>({ tipo: "idle" });
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [senha, setSenha] = useState("");

  function aplicarResposta(resposta: Awaited<ReturnType<typeof importacaoFaturaApi.processar>>, arquivo?: File) {
    if (resposta.tipo === "senha_necessaria") {
      setPasso({ tipo: "senha_necessaria", arquivo: arquivo!, mensagemErro: undefined });
    } else if (resposta.tipo === "senha_incorreta") {
      setPasso({ tipo: "senha_necessaria", arquivo: arquivo!, mensagemErro: "Senha incorreta. Tente de novo." });
    } else if (resposta.tipo === "ja_importada") {
      setPasso({ tipo: "ja_importada" });
    } else if (resposta.tipo === "erro") {
      setErro(resposta.motivo);
      setPasso({ tipo: "idle" });
    } else {
      setPasso({
        tipo: "preview",
        fatura: resposta.fatura,
        competencia: resposta.competencia,
        itens: paraEditavel(resposta.itens),
        avisos: resposta.avisos,
        hashArquivo: resposta.hashArquivo,
        arquivoNome: resposta.arquivoNome,
        textoCsv: resposta.textoCsv,
      });
    }
  }

  async function processar(arquivo: File, senhaInformada?: string) {
    setCarregando(true);
    setErro(null);
    try {
      const resposta = await importacaoFaturaApi.processar(cartaoId, arquivo, senhaInformada);
      aplicarResposta(resposta, arquivo);
    } catch {
      setErro("Não foi possível processar o arquivo. Tente de novo.");
      setPasso({ tipo: "idle" });
    } finally {
      setCarregando(false);
    }
  }

  async function mudarCompetencia(estado: Extract<Passo, { tipo: "preview" }>, competencia: string) {
    if (!estado.textoCsv) return;
    setCarregando(true);
    setErro(null);
    try {
      const resposta = await importacaoFaturaApi.mudarCompetenciaCsv({
        cartaoId,
        textoCsv: estado.textoCsv,
        arquivoNome: estado.arquivoNome,
        competencia,
      });
      aplicarResposta(resposta);
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarImportacao(estado: Extract<Passo, { tipo: "preview" }>) {
    setCarregando(true);
    setErro(null);
    try {
      const resultado = await importacaoFaturaApi.confirmar({
        cartaoId,
        hashArquivo: estado.hashArquivo,
        arquivoNome: estado.arquivoNome,
        fatura: estado.fatura,
        itens: estado.itens.map((item) => ({
          linha: item.preview.linha,
          hash: item.preview.hash,
          jaImportada: item.preview.jaImportada,
          incluida: item.incluida,
          categoriaId: item.categoriaId,
        })),
      });
      setPasso({ tipo: "concluido", importados: resultado.importados, competencia: resultado.competencia });
      queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["faturas"] });
      toast.mostrar(`${resultado.importados} lançamento(s) importado(s).`);
    } catch {
      setErro("Não foi possível confirmar a importação. O arquivo já pode ter sido importado.");
    } finally {
      setCarregando(false);
    }
  }

  function atualizarItem(indice: number, estado: Extract<Passo, { tipo: "preview" }>, mudanca: Partial<ItemEditavel>) {
    const itens = estado.itens.slice();
    itens[indice] = { ...itens[indice], ...mudanca };
    setPasso({ ...estado, itens });
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Importar fatura</h1>
        <button onClick={() => navigate("/cartoes")} className="text-sm text-slate-500 hover:underline">
          Voltar
        </button>
      </div>

      {erro && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</div>}

      {passo.tipo === "idle" && (
        <div className="space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Cartão</label>
            <select
              value={cartaoId}
              onChange={(e) => setCartaoId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Arquivo (PDF da fatura ou CSV da XP)</label>
            <input
              type="file"
              accept=".pdf,.csv"
              disabled={!cartaoId || carregando}
              onChange={(e) => e.target.files?.[0] && processar(e.target.files[0])}
              className="block w-full text-sm text-slate-600"
            />
          </div>
          {carregando && <p className="text-sm text-slate-400">Processando...</p>}
        </div>
      )}

      {passo.tipo === "senha_necessaria" && (
        <div className="space-y-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-700">Este PDF está protegido por senha.</p>
          {passo.mensagemErro && <p className="text-sm text-red-600">{passo.mensagemErro}</p>}
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Senha do PDF"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
          <button
            onClick={() => processar(passo.arquivo, senha)}
            disabled={carregando || !senha}
            className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Continuar
          </button>
        </div>
      )}

      {passo.tipo === "ja_importada" && (
        <div className="space-y-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-700">
            Esta fatura já foi importada. Para importar de novo, desfaça a importação anterior na tela do cartão.
          </p>
          <button onClick={() => setPasso({ tipo: "idle" })} className="text-sm text-brand-600 hover:underline">
            Tentar outro arquivo
          </button>
        </div>
      )}

      {passo.tipo === "preview" && (
        <PreviewFatura
          estado={passo}
          grupos={grupos}
          onAtualizarItem={(i, mudanca) => atualizarItem(i, passo, mudanca)}
          onMudarCompetencia={(competencia) => mudarCompetencia(passo, competencia)}
          onConfirmar={() => confirmarImportacao(passo)}
          carregando={carregando}
        />
      )}

      {passo.tipo === "concluido" && (
        <div className="space-y-3 rounded-xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-700">
            {passo.importados} lançamento(s) importado(s) na fatura de {nomeMes(passo.competencia)}.
          </p>
          <button
            onClick={() => navigate(`/cartoes/fatura/${cartaoId}`)}
            className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Ver fatura
          </button>
        </div>
      )}
    </div>
  );
}

function PreviewFatura({
  estado,
  grupos,
  onAtualizarItem,
  onMudarCompetencia,
  onConfirmar,
  carregando,
}: {
  estado: Extract<Passo, { tipo: "preview" }>;
  grupos: ReturnType<typeof useGrupos>["data"];
  onAtualizarItem: (indice: number, mudanca: Partial<ItemEditavel>) => void;
  onMudarCompetencia: (competencia: string) => void;
  onConfirmar: () => void;
  carregando: boolean;
}) {
  const { itens, avisos, competencia, fatura, textoCsv } = estado;
  const totalIncluidos = useMemo(() => itens.filter((i) => i.incluida).length, [itens]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <p className="text-sm font-medium text-slate-900">Competência: {nomeMes(competencia)}</p>
        <p className="text-xs text-slate-500">
          Fechamento {fatura.fechamento} · Vencimento {fatura.vencimento}
          {fatura.totalImpressoCentavos != null && <> · Total impresso {formatCentavosBRL(fatura.totalImpressoCentavos)}</>}
        </p>
        {textoCsv && (
          <div className="mt-2 flex items-center gap-2">
            <label className="text-xs text-slate-600">Mês errado? Escolha a competência:</label>
            <input
              type="month"
              defaultValue={competencia}
              onChange={(e) => e.target.value && onMudarCompetencia(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-xs"
            />
          </div>
        )}
      </div>

      {avisos.length > 0 && (
        <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          {avisos.map((aviso, i) => (
            <p key={i}>{aviso}</p>
          ))}
        </div>
      )}

      <p className="text-sm text-slate-600">
        {totalIncluidos} de {itens.length} selecionado(s) para importar.
      </p>
      <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        {itens.map((item, i) => {
          const { preview } = item;
          return (
            <div key={i} className={`space-y-2 px-4 py-3 ${preview.jaImportada ? "opacity-50" : ""}`}>
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={item.incluida}
                  disabled={preview.jaImportada}
                  onChange={(e) => onAtualizarItem(i, { incluida: e.target.checked })}
                  className="mt-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {preview.linha.descricaoOriginal}
                    {preview.linha.parcelaNumero != null && (
                      <span className="ml-1 text-xs text-slate-400">
                        {preview.linha.parcelaNumero}/{preview.linha.parcelaTotal}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {preview.linha.data} ·{" "}
                    {formatCentavosBRL(preview.linha.natureza === "CREDITO" ? -Math.abs(preview.linha.valorCentavos) : -preview.linha.valorCentavos)}
                    {preview.jaImportada && " · já importado"}
                    {preview.duplicataSimilar && !preview.jaImportada && " · possível duplicata"}
                    {preview.ligaAoParcelamento && " · parcela ligada à anterior"}
                  </p>
                </div>
              </div>
              <div className="ml-7">
                <SeletorCategoria grupos={grupos ?? []} value={item.categoriaId} onChange={(categoriaId) => onAtualizarItem(i, { categoriaId })} placeholder="Sem categoria" />
              </div>
            </div>
          );
        })}
        {itens.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-400">Nenhum lançamento encontrado na fatura.</p>}
      </div>
      <button
        onClick={onConfirmar}
        disabled={carregando || totalIncluidos === 0}
        className="w-full rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        Importar {totalIncluidos} lançamento(s)
      </button>
    </div>
  );
}
