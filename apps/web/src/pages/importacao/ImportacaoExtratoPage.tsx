import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useContas, useCartoes, useGrupos } from "@/hooks/useCadastros";
import { importacaoExtratoApi } from "@/api/importacaoExtrato";
import { useToast } from "@/context/ToastContext";
import { formatCentavosBRL } from "@/lib/money";
import { nomeMes } from "@/lib/competencia";
import { SeletorCategoria } from "@/components/SeletorCategoria";
import type { BancoLayout, FormatoDataCsv, ItemPreviewExtrato, LinhaExtrato } from "@/types";

interface ItemEditavel {
  preview: ItemPreviewExtrato;
  incluida: boolean;
  categoriaId: string | null;
  vinculoAceito: boolean;
  contaEscolhidaId: string | null;
  cartaoEscolhidoId: string | null;
}

function paraEditavel(itens: ItemPreviewExtrato[]): ItemEditavel[] {
  return itens.map((preview) => ({
    preview,
    incluida: preview.incluida,
    categoriaId: preview.categoriaInicial,
    vinculoAceito: preview.vinculoAceito,
    contaEscolhidaId: null,
    cartaoEscolhidoId: null,
  }));
}

type Passo =
  | { tipo: "idle" }
  | { tipo: "senha_necessaria"; arquivo: File; mensagemErro?: string }
  | { tipo: "mapeando_colunas"; cabecalho: string[]; textoArquivo: string }
  | { tipo: "escolhendo_mes"; linhas: LinhaExtrato[]; banco: BancoLayout; hashArquivo: string; meses: string[] }
  | { tipo: "preview"; itens: ItemEditavel[]; banco: BancoLayout; hashArquivo: string; arquivoNome: string }
  | { tipo: "concluido"; importados: number };

export function ImportacaoExtratoPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: contas = [] } = useContas();
  const { data: grupos = [] } = useGrupos();

  const [contaId, setContaId] = useState(params.get("contaId") ?? "");
  const [passo, setPasso] = useState<Passo>({ tipo: "idle" });
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [senha, setSenha] = useState("");
  const [arquivoNome, setArquivoNome] = useState("extrato");

  async function processar(arquivo: File, senhaInformada?: string) {
    setCarregando(true);
    setErro(null);
    try {
      const resposta = await importacaoExtratoApi.processar(contaId, arquivo, senhaInformada);
      setArquivoNome(arquivo.name);
      if (resposta.tipo === "senha_necessaria") {
        setPasso({ tipo: "senha_necessaria", arquivo });
      } else if (resposta.tipo === "senha_incorreta") {
        setPasso({ tipo: "senha_necessaria", arquivo, mensagemErro: "Senha incorreta. Tente de novo." });
      } else if (resposta.tipo === "erro") {
        setErro(resposta.motivo);
        setPasso({ tipo: "idle" });
      } else if (resposta.tipo === "mapeando_colunas") {
        setPasso({ tipo: "mapeando_colunas", cabecalho: resposta.cabecalho, textoArquivo: resposta.textoArquivo });
      } else if (resposta.tipo === "escolhendo_mes") {
        setPasso({ tipo: "escolhendo_mes", linhas: resposta.linhas, banco: resposta.banco, hashArquivo: resposta.hashArquivo, meses: resposta.meses });
      } else {
        setPasso({ tipo: "preview", itens: paraEditavel(resposta.itens), banco: resposta.banco, hashArquivo: resposta.hashArquivo, arquivoNome: arquivo.name });
      }
    } catch (e) {
      setErro("Não foi possível processar o arquivo. Tente de novo.");
      setPasso({ tipo: "idle" });
    } finally {
      setCarregando(false);
    }
  }

  async function escolherMes(estado: Extract<Passo, { tipo: "escolhendo_mes" }>, mes: string | null) {
    setCarregando(true);
    try {
      const { itens } = await importacaoExtratoApi.previewMes(contaId, estado.linhas, mes ?? undefined);
      setPasso({ tipo: "preview", itens: paraEditavel(itens), banco: estado.banco, hashArquivo: estado.hashArquivo, arquivoNome });
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarMapeamento(estado: Extract<Passo, { tipo: "mapeando_colunas" }>, colunas: {
    indiceData: number;
    indiceDescricao: number;
    indiceValor: number | null;
    indiceDebito: number | null;
    indiceCredito: number | null;
    formatoData: FormatoDataCsv;
  }) {
    setCarregando(true);
    setErro(null);
    try {
      const resposta = await importacaoExtratoApi.mapearCsv({
        contaId,
        textoArquivo: estado.textoArquivo,
        cabecalho: estado.cabecalho,
        ...colunas,
      });
      if (resposta.tipo === "erro") {
        setErro(resposta.motivo);
      } else if (resposta.tipo === "escolhendo_mes") {
        setPasso({ tipo: "escolhendo_mes", linhas: resposta.linhas, banco: resposta.banco, hashArquivo: resposta.hashArquivo, meses: resposta.meses });
      } else if (resposta.tipo === "preview") {
        setPasso({ tipo: "preview", itens: paraEditavel(resposta.itens), banco: resposta.banco, hashArquivo: resposta.hashArquivo, arquivoNome });
      }
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarImportacao(estado: Extract<Passo, { tipo: "preview" }>) {
    setCarregando(true);
    setErro(null);
    try {
      const resultado = await importacaoExtratoApi.confirmar({
        contaId,
        banco: estado.banco,
        hashArquivo: estado.hashArquivo,
        arquivoNome: estado.arquivoNome,
        itens: estado.itens.map((item) => ({
          linha: item.preview.linha,
          hash: item.preview.hash,
          jaImportada: item.preview.jaImportada,
          incluida: item.incluida,
          categoriaId: item.categoriaId,
          vinculoAceito: item.vinculoAceito,
          cartaoSugeridoId: item.preview.cartaoSugerido?.id ?? null,
          competenciaSugerida: item.preview.competenciaSugerida,
          contaSugeridaId: item.preview.contaSugerida?.id ?? null,
          lancamentoParaSubstituirId: item.preview.lancamentoParaSubstituir?.id ?? null,
          contaEscolhidaParaTransferenciaId: item.contaEscolhidaId,
          cartaoEscolhidoParaFaturaId: item.cartaoEscolhidoId,
        })),
      });
      setPasso({ tipo: "concluido", importados: resultado.importados });
      queryClient.invalidateQueries({ queryKey: ["lancamentos"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.mostrar(`${resultado.importados} lançamento(s) importado(s).`);
    } catch {
      setErro("Não foi possível confirmar a importação.");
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
        <h1 className="text-lg font-semibold text-slate-900">Importar extrato</h1>
        <button onClick={() => navigate("/contas")} className="text-sm text-slate-500 hover:underline">
          Voltar
        </button>
      </div>

      {erro && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</div>}

      {passo.tipo === "idle" && (
        <div className="space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Conta</label>
            <select
              value={contaId}
              onChange={(e) => setContaId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Arquivo (PDF ou CSV)</label>
            <input
              type="file"
              accept=".pdf,.csv"
              disabled={!contaId || carregando}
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

      {passo.tipo === "mapeando_colunas" && (
        <MapeamentoCsvForm cabecalho={passo.cabecalho} onConfirmar={(colunas) => confirmarMapeamento(passo, colunas)} carregando={carregando} />
      )}

      {passo.tipo === "escolhendo_mes" && (
        <div className="space-y-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-700">Este arquivo tem lançamentos de mais de um mês. Escolha qual mês revisar:</p>
          <div className="flex flex-wrap gap-2">
            {passo.meses.map((mes) => (
              <button
                key={mes}
                onClick={() => escolherMes(passo, mes)}
                disabled={carregando}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
              >
                {nomeMes(mes)}
              </button>
            ))}
          </div>
          <button onClick={() => escolherMes(passo, null)} disabled={carregando} className="text-sm text-brand-600 hover:underline">
            Revisar todos os meses juntos
          </button>
        </div>
      )}

      {passo.tipo === "preview" && (
        <PreviewExtrato
          itens={passo.itens}
          grupos={grupos}
          contas={contas.filter((c) => c.id !== contaId)}
          onAtualizarItem={(i, mudanca) => atualizarItem(i, passo, mudanca)}
          onConfirmar={() => confirmarImportacao(passo)}
          carregando={carregando}
        />
      )}

      {passo.tipo === "concluido" && (
        <div className="space-y-3 rounded-xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-700">{passo.importados} lançamento(s) importado(s) com sucesso.</p>
          <button onClick={() => navigate("/lancamentos")} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Ver lançamentos
          </button>
        </div>
      )}
    </div>
  );
}

function MapeamentoCsvForm({
  cabecalho,
  onConfirmar,
  carregando,
}: {
  cabecalho: string[];
  onConfirmar: (colunas: {
    indiceData: number;
    indiceDescricao: number;
    indiceValor: number | null;
    indiceDebito: number | null;
    indiceCredito: number | null;
    formatoData: FormatoDataCsv;
  }) => void;
  carregando: boolean;
}) {
  const [indiceData, setIndiceData] = useState(0);
  const [indiceDescricao, setIndiceDescricao] = useState(1);
  const [usarDebitoCredito, setUsarDebitoCredito] = useState(false);
  const [indiceValor, setIndiceValor] = useState(2);
  const [indiceDebito, setIndiceDebito] = useState(2);
  const [indiceCredito, setIndiceCredito] = useState(3);
  const [formatoData, setFormatoData] = useState<FormatoDataCsv>("DMY");

  return (
    <div className="space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <p className="text-sm text-slate-700">Não reconheci este CSV. Indique qual coluna é cada campo:</p>
      <p className="text-xs text-slate-400">Cabeçalho: {cabecalho.join(" | ")}</p>

      <ColunaSelect label="Data" cabecalho={cabecalho} value={indiceData} onChange={setIndiceData} />
      <ColunaSelect label="Descrição" cabecalho={cabecalho} value={indiceDescricao} onChange={setIndiceDescricao} />

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={usarDebitoCredito} onChange={(e) => setUsarDebitoCredito(e.target.checked)} />
        Colunas separadas de débito e crédito
      </label>

      {usarDebitoCredito ? (
        <>
          <ColunaSelect label="Débito" cabecalho={cabecalho} value={indiceDebito} onChange={setIndiceDebito} />
          <ColunaSelect label="Crédito" cabecalho={cabecalho} value={indiceCredito} onChange={setIndiceCredito} />
        </>
      ) : (
        <ColunaSelect label="Valor" cabecalho={cabecalho} value={indiceValor} onChange={setIndiceValor} />
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Formato da data</label>
        <select
          value={formatoData}
          onChange={(e) => setFormatoData(e.target.value as FormatoDataCsv)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="DMY">Dia/Mês/Ano</option>
          <option value="YMD">Ano-Mês-Dia</option>
        </select>
      </div>

      <button
        disabled={carregando}
        onClick={() =>
          onConfirmar({
            indiceData,
            indiceDescricao,
            indiceValor: usarDebitoCredito ? null : indiceValor,
            indiceDebito: usarDebitoCredito ? indiceDebito : null,
            indiceCredito: usarDebitoCredito ? indiceCredito : null,
            formatoData,
          })
        }
        className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        Continuar
      </button>
    </div>
  );
}

function ColunaSelect({
  label,
  cabecalho,
  value,
  onChange,
}: {
  label: string;
  cabecalho: string[];
  value: number;
  onChange: (i: number) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
        {cabecalho.map((col, i) => (
          <option key={i} value={i}>
            {col || `Coluna ${i + 1}`}
          </option>
        ))}
      </select>
    </div>
  );
}

function PreviewExtrato({
  itens,
  grupos,
  contas,
  onAtualizarItem,
  onConfirmar,
  carregando,
}: {
  itens: ItemEditavel[];
  grupos: ReturnType<typeof useGrupos>["data"];
  contas: ReturnType<typeof useContas>["data"];
  onAtualizarItem: (indice: number, mudanca: Partial<ItemEditavel>) => void;
  onConfirmar: () => void;
  carregando: boolean;
}) {
  const totalIncluidos = useMemo(() => itens.filter((i) => i.incluida).length, [itens]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">{totalIncluidos} de {itens.length} selecionado(s) para importar.</p>
      <div className="divide-y divide-slate-100 rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        {itens.map((item, i) => {
          const { preview } = item;
          const temVinculoCartao = preview.cartaoSugerido != null;
          const temVinculoConta = preview.contaSugerida != null;
          const precisaEscolherConta = preview.sugereTransferenciaPix && !temVinculoConta;
          const precisaEscolherCartao = preview.sugereFaturaGenerica && !temVinculoCartao;
          const ehVinculo = temVinculoCartao || temVinculoConta || precisaEscolherConta || precisaEscolherCartao;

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
                  <p className="truncate text-sm font-medium text-slate-900">{preview.linha.descricaoOriginal}</p>
                  <p className="text-xs text-slate-500">
                    {preview.linha.data} · {formatCentavosBRL(preview.linha.valorCentavos)}
                    {preview.jaImportada && " · já importado"}
                    {preview.duplicataSimilar && !preview.jaImportada && " · possível duplicata"}
                  </p>
                </div>
              </div>

              {ehVinculo && (
                <div className="ml-7 space-y-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
                  {temVinculoCartao && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={item.vinculoAceito} onChange={(e) => onAtualizarItem(i, { vinculoAceito: e.target.checked })} />
                      Pagamento da fatura de {preview.cartaoSugerido!.nome} ({preview.competenciaSugerida && nomeMes(preview.competenciaSugerida)})
                    </label>
                  )}
                  {temVinculoConta && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={item.vinculoAceito} onChange={(e) => onAtualizarItem(i, { vinculoAceito: e.target.checked })} />
                      Transferência para {preview.contaSugerida!.nome}
                    </label>
                  )}
                  {(precisaEscolherConta || precisaEscolherCartao) && (
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.vinculoAceito}
                        onChange={(e) => onAtualizarItem(i, { vinculoAceito: e.target.checked })}
                      />
                      <span>{precisaEscolherConta ? "Transferência (Pix) para:" : "Pagamento da fatura do cartão:"}</span>
                      {precisaEscolherConta && (
                        <select
                          value={item.contaEscolhidaId ?? ""}
                          onChange={(e) => onAtualizarItem(i, { contaEscolhidaId: e.target.value || null })}
                          className="rounded border border-slate-300 px-1 py-0.5"
                        >
                          <option value="">Selecione...</option>
                          {(contas ?? []).map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!ehVinculo && (
                <div className="ml-7">
                  <SeletorCategoria
                    grupos={grupos ?? []}
                    value={item.categoriaId}
                    onChange={(categoriaId) => onAtualizarItem(i, { categoriaId })}
                    placeholder="Sem categoria"
                  />
                </div>
              )}
            </div>
          );
        })}
        {itens.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-400">Nenhum lançamento encontrado no arquivo.</p>}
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
