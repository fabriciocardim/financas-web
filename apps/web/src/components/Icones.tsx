import type { ReactNode } from "react";
import clsx from "clsx";

// Traçados no estilo Lucide; decorativos por padrão (aria-hidden): o significado vem do texto ao lado.
function Icone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={clsx("h-4 w-4 shrink-0", className)}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

export const IconeChevronBaixo = ({ className }: Props) => (
  <Icone className={className}>
    <path d="m6 9 6 6 6-6" />
  </Icone>
);

export const IconeChevronDireita = ({ className }: Props) => (
  <Icone className={className}>
    <path d="m9 18 6-6-6-6" />
  </Icone>
);

export const IconeAlerta = ({ className }: Props) => (
  <Icone className={className}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </Icone>
);

export const IconeSetaCima = ({ className }: Props) => (
  <Icone className={className}>
    <path d="m5 12 7-7 7 7" />
    <path d="M12 19V5" />
  </Icone>
);

export const IconeSetaBaixo = ({ className }: Props) => (
  <Icone className={className}>
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </Icone>
);

export const IconeMenos = ({ className }: Props) => (
  <Icone className={className}>
    <path d="M5 12h14" />
  </Icone>
);

export const IconeCirculoCheck = ({ className }: Props) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={clsx("h-5 w-5 shrink-0", className)}>
    <circle cx="12" cy="12" r="10" fill="currentColor" />
    <path d="m8 12 3 3 5-6" fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconeCirculo = ({ className }: Props) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={clsx("h-5 w-5 shrink-0", className)}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth={2} />
  </svg>
);
