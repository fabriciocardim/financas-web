import type { Lancamento } from "@/types";

export function totalPeriodo(lancamentos: Lancamento[]): number {
  return lancamentos
    .filter((l) => l.tipo === "RECEITA" || l.tipo === "DESPESA")
    .reduce((acc, l) => acc + l.valorCentavos, 0);
}

export function totalMesDeConta(lancamentos: Lancamento[]): number {
  return (
    totalPeriodo(lancamentos) +
    lancamentos.filter((l) => l.tipo === "PAGAMENTO_FATURA").reduce((acc, l) => acc + l.valorCentavos, 0)
  );
}

export function agruparPorDia(lancamentos: Lancamento[]): Array<{ dia: string; itens: Lancamento[] }> {
  const porDia = new Map<string, Lancamento[]>();
  for (const l of lancamentos) {
    const dia = l.data.slice(0, 10);
    porDia.set(dia, [...(porDia.get(dia) ?? []), l]);
  }
  return Array.from(porDia.entries())
    .sort(([diaA], [diaB]) => (diaA < diaB ? 1 : -1))
    .map(([dia, itens]) => ({ dia, itens }));
}

export function valorExibido(l: Lancamento): number {
  if (l.tipo === "DESPESA") return -Math.abs(l.valorCentavos);
  if (l.tipo === "RECEITA") return Math.abs(l.valorCentavos);
  return l.valorCentavos;
}

export function formatarDiaCabecalho(dataIso: string): string {
  const [ano, mes, dia] = dataIso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}
