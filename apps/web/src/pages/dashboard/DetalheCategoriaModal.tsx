import { useQuery } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { dashboardApi } from "@/api/dashboard";
import { formatCentavosBRL } from "@/lib/money";
import { valorExibido } from "@/lib/lancamentoCalc";

export function DetalheCategoriaModal({
  categoriaId,
  rotulo,
  mes,
  tipo,
  onClose,
}: {
  categoriaId: string;
  rotulo: string;
  mes: string;
  tipo: "RECEITA" | "DESPESA";
  onClose: () => void;
}) {
  const { data: lancamentos = [] } = useQuery({
    queryKey: ["dashboard", "detalhe", categoriaId, mes, tipo],
    queryFn: () => dashboardApi.detalheCategoria(categoriaId, mes, tipo),
  });

  return (
    <Modal title={rotulo} onClose={onClose}>
      <div className="divide-y divide-slate-100">
        {lancamentos.map((l) => (
          <div key={l.id} className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm text-slate-800">{l.descricao}</p>
              <p className="text-xs text-slate-400">{l.data.slice(8, 10)}/{l.data.slice(5, 7)}</p>
            </div>
            <span className={tipo === "RECEITA" ? "text-sm font-medium text-receita" : "text-sm font-medium text-despesa"}>
              {formatCentavosBRL(valorExibido(l))}
            </span>
          </div>
        ))}
        {lancamentos.length === 0 && <p className="py-4 text-center text-sm text-slate-400">Nada neste mês.</p>}
      </div>
    </Modal>
  );
}
