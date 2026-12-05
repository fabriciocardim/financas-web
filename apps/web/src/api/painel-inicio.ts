import { api } from "./client";

export interface Comparacao {
  mesAnterior: string;
  diferencaReceitaCentavos: number;
  diferencaDespesaCentavos: number;
}
export interface ResultadoDoMes {
  mes: string;
  saldoCentavos: number;
  receitaCentavos: number;
  despesaCentavos: number;
  comparacao: Comparacao | null;
}
export interface SaldoEmContas {
  valorCentavos: number;
  atualizadoAte: string | null;
}
export type DestinoChecklist =
  | { tipo: "FATURAS"; cartaoId: string; competencia: string }
  | { tipo: "LANCAMENTOS"; mes: string; somenteSemCategoria: boolean }
  | { tipo: "PATRIMONIO"; mes: string };
export interface ItemChecklist {
  tipo: "FATURA" | "SEM_CATEGORIA" | "SALDO";
  rotulo: string;
  feito: boolean;
  destino: DestinoChecklist;
}
export interface Checklist {
  itens: ItemChecklist[];
  feitas: number;
  total: number;
}
export interface PrevisaoMes {
  mes: string;
  receitaPrevistaCentavos: number;
  despesaPrevistaCentavos: number;
  faturasImportadasCentavos: number;
  saldoProjetadoCentavos: number | null;
  saldoAteODia20Centavos: number | null;
}
export interface PainelInicio {
  mesReferencia: string;
  resultado: ResultadoDoMes | null;
  saldo: SaldoEmContas | null;
  checklist: Checklist;
  previsao: PrevisaoMes | null;
  mostrarLembreteBackup: boolean;
}

export const painelInicioApi = {
  obter: () => api.get<PainelInicio>("/painel-inicio").then((r) => r.data),
};
