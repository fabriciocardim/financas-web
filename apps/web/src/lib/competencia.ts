export function avancar(competencia: string, meses: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const totalMeses = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(totalMeses / 12);
  const novoMes = (totalMeses % 12) + 1;
  return `${novoAno}-${String(novoMes).padStart(2, "0")}`;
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

export function toSearchable(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}
