import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { SeletorMes } from "@/components/SeletorMes";
import { useCategorias } from "@/hooks/useCadastros";
import { dashboardApi } from "@/api/dashboard";
import { formatCentavosBRL } from "@/lib/money";
import { BlocoColapsavel } from "./BlocoColapsavel";
import { ValorPorGrupoLista } from "./ValorPorGrupoLista";

export function DashboardMensalView({
  mes,
  onMesChange,
  categoriaId,
  onCategoriaChange,
  onAbrirDetalhe,
}: {
  mes: string;
  onMesChange: (mes: string) => void;
  categoriaId: string;
  onCategoriaChange: (id: string) => void;
  onAbrirDetalhe: (categoriaId: string, rotulo: string, tipo: "RECEITA" | "DESPESA") => void;
}) {
  const { data: categorias = [] } = useCategorias();
  const { data } = useQuery({
    queryKey: ["dashboard", "mensal", mes, categoriaId],
    queryFn: () => dashboardApi.mensal(mes, categoriaId || undefined),
  });

  return (
    <div className="space-y-4">
      <SeletorMes mes={mes} onChange={onMesChange} />

      <select
        value={categoriaId}
        onChange={(e) => onCategoriaChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      >
        <option value="">Todas as categorias</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Metrica titulo="Saldo do mês" valor={data.saldoDoMes} />
            <Metrica titulo="Saldo acumulado" valor={data.saldoAcumulado} />
            <Metrica titulo="Saldo em contas" valor={data.saldoEmContas} neutro />
          </div>

          {data.totalReceita === 0 && data.totalDespesa === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">
              Sem receitas nem despesas neste mês.
            </div>
          ) : (
            <>
              <BlocoColapsavel titulo="Receitas" totalCentavos={data.totalReceita} cor="receita">
                <ValorPorGrupoLista
                  titulo="Por categoria"
                  itens={data.receitas.porCategoria}
                  tipo="RECEITA"
                  onClickCategoria={(id, rotulo) => onAbrirDetalhe(id, rotulo, "RECEITA")}
                />
                <ValorPorGrupoLista titulo="Por membro" itens={data.receitas.porMembro} tipo="RECEITA" />
                <ValorPorGrupoLista titulo="Por conta" itens={data.receitas.porConta} tipo="RECEITA" />
              </BlocoColapsavel>
              <BlocoColapsavel titulo="Despesas" totalCentavos={data.totalDespesa} cor="despesa">
                <ValorPorGrupoLista
                  titulo="Por categoria"
                  itens={data.despesas.porCategoria}
                  tipo="DESPESA"
                  onClickCategoria={(id, rotulo) => onAbrirDetalhe(id, rotulo, "DESPESA")}
                />
                <ValorPorGrupoLista titulo="Por membro" itens={data.despesas.porMembro} tipo="DESPESA" />
                <ValorPorGrupoLista titulo="Por conta" itens={data.despesas.porConta} tipo="DESPESA" />
              </BlocoColapsavel>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Metrica({ titulo, valor, neutro }: { titulo: string; valor: number | null; neutro?: boolean }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <p className="text-xs text-slate-500">{titulo}</p>
      <p
        className={clsx(
          "text-lg font-semibold",
          valor == null ? "text-slate-400" : neutro ? "text-slate-900" : valor < 0 ? "text-despesa" : "text-receita",
        )}
      >
        {valor == null ? "—" : formatCentavosBRL(valor)}
      </p>
    </div>
  );
}
