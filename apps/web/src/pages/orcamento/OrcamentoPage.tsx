import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useGrupos } from "@/hooks/useCadastros";
import { orcamentoApi } from "@/api/orcamento";
import { formatCentavosBRL } from "@/lib/money";
import { estaVazio, toSearchable } from "@/lib/orcamentoCalc";
import { useToast } from "@/context/ToastContext";
import { OrcamentoLinha } from "./OrcamentoLinha";
import type { Categoria } from "@/types";

const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function OrcamentoPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: grupos = [] } = useGrupos();

  const anoAtual = new Date().getFullYear();
  const mesAtualNum = new Date().getMonth() + 1;

  const [ano, setAno] = useState(anoAtual);
  const [aba, setAba] = useState(mesAtualNum); // 0 = Padrão, 1-12 = mês
  const [busca, setBusca] = useState("");
  const [soSemOrcamento, setSoSemOrcamento] = useState(false);
  const [gruposAbertos, setGruposAbertos] = useState<Set<string>>(new Set());
  const [quantidadeMedia, setQuantidadeMedia] = useState<3 | 6 | 12>(3);

  const { data: primeiroAno } = useQuery({ queryKey: ["orcamento", "primeiro-ano"], queryFn: orcamentoApi.primeiroAno });
  const anoMinimo = Math.min(anoAtual - 1, primeiroAno ?? anoAtual - 1);
  const anoMaximo = anoAtual + 2;

  const { data: itens = [] } = useQuery({
    queryKey: ["orcamento", ano],
    queryFn: () => orcamentoApi.listarAno(ano),
  });

  const mesAba = aba > 0 ? `${ano}-${String(aba).padStart(2, "0")}` : null;

  const { data: realizado = {} } = useQuery({
    queryKey: ["orcamento", "realizado", ano, mesAba],
    queryFn: () => orcamentoApi.realizadoDoMes(ano, mesAba!),
    enabled: mesAba !== null,
  });

  const referenciaMedia = mesAba ?? `${ano}-${String(mesAtualNum).padStart(2, "0")}`;
  const { data: media = {} } = useQuery({
    queryKey: ["orcamento", "media", referenciaMedia, quantidadeMedia, aba === 0],
    queryFn: () => orcamentoApi.mediaSugerida(referenciaMedia, quantidadeMedia, aba === 0),
  });

  const valoresPorCategoria = useMemo(() => {
    const mapa = new Map<string, Record<number, number>>();
    for (const item of itens) {
      const porMes = mapa.get(item.categoriaId) ?? {};
      porMes[item.mes] = item.valorCentavos;
      mapa.set(item.categoriaId, porMes);
    }
    return mapa;
  }, [itens]);

  function valorDaAba(categoriaId: string): number {
    const porMes = valoresPorCategoria.get(categoriaId);
    if (!porMes) return 0;
    return porMes[aba === 0 ? 1 : aba] ?? 0;
  }

  function padraoDaCategoria(categoriaId: string): number | null {
    return valoresPorCategoria.get(categoriaId)?.[1] ?? null;
  }

  function semOrcamento(categoriaId: string): boolean {
    const porMes = valoresPorCategoria.get(categoriaId);
    if (!porMes) return true;
    return Array.from({ length: 12 }, (_, i) => i + 1).every((m) => estaVazio(porMes[m]));
  }

  const buscaNormalizada = toSearchable(busca.trim());

  function categoriasVisiveis(grupo: (typeof grupos)[number]): Categoria[] {
    return grupo.categorias.filter((c) => {
      if (buscaNormalizada && !toSearchable(c.nome).includes(buscaNormalizada)) return false;
      if (soSemOrcamento && !semOrcamento(c.id)) return false;
      return true;
    });
  }

  const todasCategorias = grupos.flatMap((g) => g.categorias);
  const comOrcamento = todasCategorias.filter((c) => !semOrcamento(c.id)).length;

  function grupoAberto(grupoId: string) {
    return gruposAbertos.has(grupoId) || (buscaNormalizada.length > 0);
  }

  function toggleGrupo(grupoId: string) {
    setGruposAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(grupoId)) novo.delete(grupoId);
      else novo.add(grupoId);
      return novo;
    });
  }

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ["orcamento"] });
  }

  async function copiarDeAnoAnterior() {
    if (!confirm(`Copiar orçamento de ${ano - 1} para ${ano}? Só meses vazios recebem valor.`)) return;
    const resultado = await orcamentoApi.copiarDeAno(ano, ano - 1);
    toast.mostrar(`Copiou ${resultado.copiados} valores, ${resultado.mantidos} já tinham valor`);
    invalidar();
  }

  async function forcarPadraoTodosOsMeses() {
    const preview = await orcamentoApi.previewForcarPadrao(ano);
    if (preview.meses === 0) {
      toast.mostrar("Nenhum mês difere do padrão");
      return;
    }
    if (!confirm(`Vai alterar ${preview.meses} meses em ${preview.categorias} categorias. Confirmar?`)) return;
    const resultado = await orcamentoApi.forcarPadrao(ano);
    toast.mostrar(`Alterou ${resultado.meses} meses em ${resultado.categorias} categorias`);
    invalidar();
  }

  async function aplicarDaqui(categoriaId: string, valorCentavos: number) {
    const mesInicial = aba === 0 ? 1 : aba;
    const n = await orcamentoApi.previewAplicar(ano, categoriaId, mesInicial, valorCentavos);
    const label = aba === 0 ? "todos os meses" : "daqui até dezembro";
    if (n > 0 && !confirm(`Vai substituir ${n} meses com valor. Aplicar ${label}?`)) return;
    const qtd = await orcamentoApi.aplicarAPartirDe(ano, categoriaId, mesInicial, valorCentavos);
    toast.mostrar(`${qtd} meses atualizados`);
    invalidar();
  }

  const receitaTotal = grupos
    .filter((g) => g.tipo === "RENDA")
    .flatMap((g) => g.categorias)
    .reduce((acc, c) => acc + valorDaAba(c.id), 0);
  const despesaTotal = grupos
    .filter((g) => g.tipo === "DESPESA")
    .flatMap((g) => g.categorias)
    .reduce((acc, c) => acc + valorDaAba(c.id), 0);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={ano}
          onChange={(e) => setAno(Number(e.target.value))}
          className="cifra border border-linha bg-papel-alto px-3 py-2 text-[14px] text-tinta focus:border-ledger-500 focus:outline-none"
        >
          {Array.from({ length: anoMaximo - anoMinimo + 1 }, (_, i) => anoMinimo + i).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button onClick={copiarDeAnoAnterior} className="border border-linha px-3 py-2 text-[12px] text-tinta-suave hover:border-ledger-300 hover:text-tinta">
            Copiar de {ano - 1}
          </button>
          <button onClick={forcarPadraoTodosOsMeses} className="border border-linha px-3 py-2 text-[12px] text-tinta-suave hover:border-ledger-300 hover:text-tinta">
            Forçar padrão em todos os meses
          </button>
        </div>
      </div>

      <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-linha px-1 pb-0">
        {["Padrão", ...MESES_ABREV].map((label, i) => (
          <button
            key={label}
            onClick={() => setAba(i)}
            className={clsx(
              "shrink-0 border-b-2 px-3 py-2 text-[12px] font-medium",
              aba === i ? "border-ledger-500 text-ledger-700" : "border-transparent text-tinta-suave hover:text-tinta",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 border border-linha">
        <div className="border-r border-linha p-4">
          <p className="text-[12px] text-tinta-suave">Receita</p>
          <p className="cifra mt-1 text-xl text-receita">{formatCentavosBRL(receitaTotal)}</p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-tinta-suave">Despesas</p>
          <p className="cifra mt-1 text-xl text-despesa">{formatCentavosBRL(despesaTotal)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar categoria…"
          className="flex-1 border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
        />
        <label className="flex items-center gap-2 text-[13px] text-tinta-suave">
          <input type="checkbox" checked={soSemOrcamento} onChange={(e) => setSoSemOrcamento(e.target.checked)} />
          Só sem orçamento
        </label>
      </div>
      <p className="text-[12px] text-tinta-suave">
        {comOrcamento} de {todasCategorias.length} categorias com orçamento
      </p>

      <div className="flex items-center gap-2 text-[12px] text-tinta-suave">
        <span>Média sugerida:</span>
        {([3, 6, 12] as const).map((n) => (
          <button
            key={n}
            onClick={() => setQuantidadeMedia(n)}
            className={clsx(
              "border px-2.5 py-1",
              quantidadeMedia === n ? "border-tinta bg-tinta text-papel-alto" : "border-linha text-tinta-suave",
            )}
          >
            {n}m
          </button>
        ))}
      </div>

      {grupos.map((grupo) => {
        const categorias = categoriasVisiveis(grupo);
        if (categorias.length === 0) return null;
        const totalGrupo = categorias.reduce((acc, c) => acc + valorDaAba(c.id), 0);
        const aberto = grupoAberto(grupo.id);
        return (
          <div key={grupo.id} className="border border-linha bg-papel-alto">
            <button
              onClick={() => toggleGrupo(grupo.id)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span className="font-serif text-[15px] italic text-tinta">{grupo.nome}</span>
              <span className="flex items-center gap-3 text-[13px] text-tinta-suave">
                <span className="cifra">{formatCentavosBRL(totalGrupo)}</span>
                <span className="text-[11px]">{aberto ? "▾" : "▸"}</span>
              </span>
            </button>
            {aberto && (
              <div className="divide-y divide-linha border-t border-linha">
                {categorias.map((categoria) => (
                  <div key={categoria.id}>
                    <OrcamentoLinha
                      categoria={categoria}
                      ano={ano}
                      aba={aba}
                      valorAtual={valorDaAba(categoria.id)}
                      padrao={padraoDaCategoria(categoria.id)}
                      realizado={realizado[categoria.id]}
                      media={media[categoria.id] ?? null}
                      onSalvo={invalidar}
                    />
                    <div className="px-4 pb-2">
                      <button
                        onClick={() => aplicarDaqui(categoria.id, valorDaAba(categoria.id))}
                        className="text-[11px] text-tinta-suave underline-offset-2 hover:text-ledger-600 hover:underline"
                      >
                        {aba === 0 ? "Aplicar a todos os meses" : "Aplicar daqui até dezembro"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
