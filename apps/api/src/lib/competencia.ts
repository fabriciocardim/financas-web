/** Competência = mês contábil "AAAA-MM" ao qual um lançamento pertence. */

export function deConta(dataIso: string): string {
  return dataIso.slice(0, 7);
}

export function avancar(competencia: string, meses: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const totalMeses = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(totalMeses / 12);
  const novoMes = (totalMeses % 12) + 1;
  return `${novoAno}-${String(novoMes).padStart(2, "0")}`;
}

// RN-03: compra de cartão até o dia do fechamento entra na fatura que fecha no mês da compra;
// depois do fechamento, na do mês seguinte. A competência final é o mês do VENCIMENTO dessa fatura.
export function deCartao(
  dataCompraIso: string,
  diaFechamento: number,
  diaVencimento: number,
): string {
  const dia = Number(dataCompraIso.slice(8, 10));
  const mesDaCompra = deConta(dataCompraIso);
  const mesDoFechamento = dia <= diaFechamento ? mesDaCompra : avancar(mesDaCompra, 1);
  return doVencimento(mesDoFechamento, diaFechamento, diaVencimento);
}

export function doVencimento(mesDoFechamento: string, diaFechamento: number, diaVencimento: number): string {
  return diaVencimento <= diaFechamento ? avancar(mesDoFechamento, 1) : mesDoFechamento;
}

/** Fechamento e vencimento ("AAAA-MM-DD") da fatura cuja competência (mês do vencimento, RN-03) é [competencia]. */
export function datasDaFatura(
  competencia: string,
  diaFechamento: number,
  diaVencimento: number,
): { fechamento: string; vencimento: string } {
  const mesDoFechamento = diaVencimento <= diaFechamento ? avancar(competencia, -1) : competencia;
  return {
    fechamento: `${mesDoFechamento}-${String(diaFechamento).padStart(2, "0")}`,
    vencimento: `${competencia}-${String(diaVencimento).padStart(2, "0")}`,
  };
}

const MESES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export function nomeMes(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  return `${MESES_PT[mes - 1]} ${ano}`;
}

export function mesAtualIso(): string {
  return new Date().toISOString().slice(0, 7);
}
