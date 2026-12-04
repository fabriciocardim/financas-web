/**
 * Valores monetários são sempre inteiros em centavos (RN-13 do app original).
 * Despesas são armazenadas como negativas, receitas como positivas.
 */

export function formatCentavosBRL(centavos: number): string {
  const reais = centavos / 100;
  return reais.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Divide `cents` em `n` partes cuja soma bate exatamente; o resto fica na primeira parte. */
export function splitEvenly(cents: number, n: number): number[] {
  const sinal = cents < 0 ? -1 : 1;
  const abs = Math.abs(cents);
  const base = Math.floor(abs / n);
  const resto = abs % n;
  const partes = [base + resto, ...Array(n - 1).fill(base)];
  return partes.map((p) => p * sinal);
}

export function parseReaisToCentavos(input: string): number {
  const normalized = input
    .replace(/[^\d,.-]/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const value = Number.parseFloat(normalized);
  if (Number.isNaN(value)) return 0;
  return Math.round(value * 100);
}
