import { useState } from "react";
import { aplicarMascara, mascaraParaCentavos } from "@/lib/moneyMask";

interface CampoValorProps {
  valorCentavos: number;
  onChange: (centavos: number) => void;
  onCommit?: (centavos: number) => void;
  permitirNegativo?: boolean;
  className?: string;
  autoFocus?: boolean;
  id?: string;
}

export function CampoValor({
  valorCentavos,
  onChange,
  onCommit,
  permitirNegativo = false,
  className,
  autoFocus,
  id,
}: CampoValorProps) {
  const [texto, setTexto] = useState(() => (valorCentavos === 0 ? "" : formatarInicial(valorCentavos)));

  function formatarInicial(centavos: number) {
    return aplicarMascara((centavos < 0 ? "-" : "") + String(Math.abs(centavos)), permitirNegativo);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const novoTexto = aplicarMascara(e.target.value, permitirNegativo);
    setTexto(novoTexto);
    onChange(mascaraParaCentavos(novoTexto));
  }

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoFocus={autoFocus}
      value={texto}
      onChange={handleChange}
      onBlur={() => onCommit?.(mascaraParaCentavos(texto))}
      placeholder="0,00"
      className={
        className ??
        "w-full rounded-lg border border-slate-300 px-3 py-2 text-right text-lg font-medium focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
      }
    />
  );
}
