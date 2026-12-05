/**
 * Interpreta texto no padrão brasileiro (milhar "." e decimal ","), mas aceita "." como decimal
 * quando não é ambíguo com o separador de milhar (só 1 ou 2 dígitos depois do ponto) — teclados
 * numéricos de celular normalmente só têm ".". Nunca lança exceção; retorna null para entrada
 * inválida. Resultado em centavos (sinal incluso).
 */

const THOUSANDS_PATTERN = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN_PATTERN = /^\d+(,\d{1,2})?$/;
const PONTO_COMO_DECIMAL_PATTERN = /^\d+\.\d{1,2}$/;

export function parseMoneyToCents(input: string): number | null {
  let s = input.trim();
  if (s.length === 0) return null;

  // O sinal de negativo pode vir antes OU depois do prefixo "R$" ("-R$ 6,59" ou "R$ -6,59").
  let negative = false;
  if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1).trim();
  }

  if (s.startsWith("R$")) {
    s = s.slice(2).trim();
  }

  if (!negative && s.startsWith("-")) {
    negative = true;
    s = s.slice(1).trim();
  }
  if (s.length === 0) return null;

  if (PONTO_COMO_DECIMAL_PATTERN.test(s)) {
    s = s.replace(".", ",");
  }

  if (!THOUSANDS_PATTERN.test(s) && !PLAIN_PATTERN.test(s)) {
    return null;
  }

  const parts = s.split(",");
  const integerDigits = parts[0].replace(/\./g, "");
  const fractionDigits = parts.length > 1 ? parts[1] : "0";

  if (!/^\d+$/.test(integerDigits)) return null;
  const fractionPadded = fractionDigits.padEnd(2, "0");
  if (!/^\d+$/.test(fractionPadded)) return null;

  const integerValue = BigInt(integerDigits);
  const fractionValue = BigInt(fractionPadded);
  const totalCents = integerValue * 100n + fractionValue;
  const signedCents = negative ? -totalCents : totalCents;
  return Number(signedCents);
}
