export function formatCentavosBRL(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Converte string digitada (com máscara "dígitos = centavos") para centavos. */
export function maskedInputToCentavos(digits: string): number {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return 0;
  return Number.parseInt(clean, 10);
}
