/** Replica MoneyMask.kt: dígitos entram da direita para a esquerda como centavos. */
export function aplicarMascara(entradaBruta: string, permitirNegativo: boolean): string {
  const digitos = entradaBruta.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12);
  const qtdMenos = (entradaBruta.match(/-/g) ?? []).length;
  const negativo = permitirNegativo && qtdMenos % 2 === 1;
  const sinal = negativo ? "-" : "";
  if (!digitos) return sinal;
  const comPad = digitos.padStart(3, "0");
  const inteiro = comPad.slice(0, -2);
  const fracao = comPad.slice(-2);
  return sinal + agruparMilhar(inteiro) + "," + fracao;
}

function agruparMilhar(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function mascaraParaCentavos(mascarado: string): number {
  const negativo = mascarado.trim().startsWith("-");
  const digitos = mascarado.replace(/\D/g, "");
  const valor = digitos ? Number.parseInt(digitos, 10) : 0;
  return negativo ? -valor : valor;
}

export function centavosParaMascara(centavos: number): string {
  const negativo = centavos < 0;
  const digitos = String(Math.abs(centavos));
  return aplicarMascara((negativo ? "-" : "") + digitos, true);
}
