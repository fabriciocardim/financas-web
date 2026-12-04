import { useState } from "react";
import clsx from "clsx";
import { mesAtualIso } from "@/lib/competencia";
import { DashboardMensalView } from "./DashboardMensalView";
import { DashboardAnualView } from "./DashboardAnualView";
import { DetalheCategoriaModal } from "./DetalheCategoriaModal";

export function DashboardPage() {
  const [modo, setModo] = useState<"MES" | "ANO">("MES");
  const [mes, setMes] = useState(mesAtualIso());
  const [ano, setAno] = useState(new Date().getFullYear());
  const [categoriaId, setCategoriaId] = useState("");
  const [detalhe, setDetalhe] = useState<{ categoriaId: string; rotulo: string; tipo: "RECEITA" | "DESPESA" } | null>(
    null,
  );

  return (
    <div className="space-y-5 pb-10">
      <div className="flex gap-4 border-b border-linha">
        {(["MES", "ANO"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setModo(m)}
            className={clsx(
              "border-b-2 px-1 py-2 text-[13px] font-medium transition-colors",
              modo === m ? "border-ledger-500 text-ledger-700" : "border-transparent text-tinta-suave hover:text-tinta",
            )}
          >
            {m === "MES" ? "Mês" : "Ano"}
          </button>
        ))}
      </div>

      {modo === "MES" ? (
        <DashboardMensalView
          mes={mes}
          onMesChange={setMes}
          categoriaId={categoriaId}
          onCategoriaChange={setCategoriaId}
          onAbrirDetalhe={(catId, rotulo, tipo) => setDetalhe({ categoriaId: catId, rotulo, tipo })}
        />
      ) : (
        <DashboardAnualView ano={ano} onAnoChange={setAno} categoriaId={categoriaId} onCategoriaChange={setCategoriaId} />
      )}

      {detalhe && (
        <DetalheCategoriaModal
          categoriaId={detalhe.categoriaId}
          rotulo={detalhe.rotulo}
          mes={mes}
          tipo={detalhe.tipo}
          onClose={() => setDetalhe(null)}
        />
      )}
    </div>
  );
}
