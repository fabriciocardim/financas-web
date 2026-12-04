import type { Grupo } from "@/types";

export function SeletorCategoria({
  grupos,
  value,
  onChange,
  tipo,
  placeholder = "Selecione a categoria",
}: {
  grupos: Grupo[];
  value: string | null;
  onChange: (categoriaId: string) => void;
  tipo?: "RENDA" | "DESPESA";
  placeholder?: string;
}) {
  const gruposFiltrados = tipo ? grupos.filter((g) => g.tipo === tipo) : grupos;
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="w-full border border-linha bg-papel-alto px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {gruposFiltrados.map((grupo) => (
        <optgroup key={grupo.id} label={grupo.nome}>
          {grupo.categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
