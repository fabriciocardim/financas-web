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
    <div className="space-y-5">
      <SeletorMes mes={mes} onChange={onMesChange} />

      <select
        value={categoriaId}
        onChange={(e) => onCategoriaChange(e.target.value)}
        className="w-full border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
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
          <div className="border border-linha p-5 text-center">
            <p className="text-[12px] text-tinta-suave">Saldo do mês</p>
            <p
              className={clsx(
                "mt-1 font-serif text-4xl italic",
                data.saldoDoMes == null ? "text-tinta-suave" : data.saldoDoMes < 0 ? "text-despesa" : "text-receita",
              )}
            >
              {data.saldoDoMes == null ? "—" : formatCentavosBRL(data.saldoDoMes)}
            </p>
            <div className="mt-3 flex justify-center gap-6 border-t border-linha pt-3 text-[12px]">
              <span className="text-tinta-suave">
                Acumulado{" "}
                <span className="cifra text-tinta">
                  {data.saldoAcumulado == null ? "—" : formatCentavosBRL(data.saldoAcumulado)}
                </span>
              </span>
              <span className="text-tinta-suave">
                Em contas{" "}
                <span className="cifra text-tinta">
                  {data.saldoEmContas == null ? "—" : formatCentavosBRL(data.saldoEmContas)}
                </span>
              </span>
            </div>
          </div>

          {data.totalReceita === 0 && data.totalDespesa === 0 ? (
            <div className="border border-dashed border-linha p-8 text-center text-[13px] text-tinta-suave">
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
