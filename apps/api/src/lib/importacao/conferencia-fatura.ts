import type { ConferenciaFatura, LinhaFatura } from "./types.js";

/**
 * Conferência do total (RF-04): soma das linhas marcadas x total impresso na fatura. Uma
 * diferença de até TOLERANCIA_CENTAVOS é arredondamento do banco (o Nubank imprime R$ 0,01 de
 * diferença no mesmo item); maior que isso é divergência. Sem total impresso, nunca declara
 * igualdade.
 */
export const TOLERANCIA_CENTAVOS = 5;

export function calcularConferencia(marcadas: LinhaFatura[], totalImpressoCentavos: number | null): ConferenciaFatura {
  const soma = marcadas.reduce((acc, linha) => acc + linha.valorCentavos, 0);
  if (totalImpressoCentavos == null) {
    return { somaMarcadasCentavos: soma, totalImpressoCentavos: null, diferencaCentavos: null, estado: "SEM_TOTAL" };
  }
  const diferenca = soma - totalImpressoCentavos;
  const estado = diferenca === 0 ? "IGUAL" : Math.abs(diferenca) <= TOLERANCIA_CENTAVOS ? "ARREDONDAMENTO" : "DIVERGENTE";
  return { somaMarcadasCentavos: soma, totalImpressoCentavos, diferencaCentavos: diferenca, estado };
}

/**
 * Decide se uma linha da revisão de importação nasce marcada pra incluir. Hash exato
 * (jaImportada) já não inclui. Duplicata similar do tipo TRANSFERENCIA não é só um aviso (RN-09
 * original): é uma dedução de que o movimento já está coberto por uma transferência existente,
 * então nasce desmarcada (o usuário ainda pode marcar de volta se achar engano). Duplicata
 * genérica (qualquer outro tipo) continua só aviso, incluida nasce true.
 */
export function incluidaPadrao(jaImportada: boolean, tipoDuplicataSimilar: string | null): boolean {
  if (jaImportada) return false;
  if (tipoDuplicataSimilar === "TRANSFERENCIA") return false;
  return true;
}
