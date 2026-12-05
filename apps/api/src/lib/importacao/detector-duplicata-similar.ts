const JANELA_DIAS = 2;

interface LancamentoExistente {
  data: Date | string;
  valorCentavos: number;
  [key: string]: unknown;
}

function diasEntre(a: string, b: string): number {
  const epochDays = (iso: string) => Math.floor(new Date(`${iso}T00:00:00.000Z`).getTime() / 86_400_000);
  return epochDays(a) - epochDays(b);
}

function dentroDaJanela(dataA: string, dataB: string): boolean {
  return Math.abs(diasEntre(dataA, dataB)) <= JANELA_DIAS;
}

function dataIso(d: Date | string): string {
  return typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

/**
 * US3 cenário 3 (RN-09): mesma conta, mesmo valor, data dentro de ±2 dias de um lançamento já
 * existente — não é duplicata exata (hash diferente), mas é candidata o suficiente para virar
 * aviso na revisão em vez de entrar direto sem chamar atenção.
 */
export function encontrarDuplicataSimilar<T extends LancamentoExistente>(
  data: string,
  valorCentavos: number,
  existentes: T[],
): T | null {
  return (
    existentes.find((existente) => existente.valorCentavos === valorCentavos && dentroDaJanela(data, dataIso(existente.data))) ??
    null
  );
}
