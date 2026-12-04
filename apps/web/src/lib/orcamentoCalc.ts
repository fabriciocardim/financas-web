export function estaVazio(valorCentavos: number | null | undefined): boolean {
  return valorCentavos == null || valorCentavos === 0;
}

export function estaAjustado(valorMes: number | null | undefined, padrao: number | null | undefined): boolean {
  if (padrao == null || padrao === 0) return false;
  if (valorMes == null || valorMes === 0) return false;
  return valorMes !== padrao;
}

export function toSearchable(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}
