/** Tipos do domínio de importação (specs/007-importacao-extrato, specs/039-importacao-fatura). */

/** Uma transação já interpretada por um parser de extrato, antes de virar Lancamento (ainda sem
 * categoria/conta/membro — isso acontece na revisão). Valor em centavos (sinal incluso). */
export interface LinhaExtrato {
  data: string; // "AAAA-MM-DD"
  descricaoOriginal: string;
  valorCentavos: number;
  ordemNoDia: number;
}

export type NaturezaLinhaFatura = "COMPRA" | "ENCARGO" | "CREDITO";
export type MotivoIgnorada = "PAGAMENTO_ANTERIOR" | "SALDO_ANTERIOR" | "PARCELA_FUTURA" | "RESUMO";

/** Uma linha de lançamento lida da fatura, ainda sem categoria/membro. valorCentavos segue o sinal
 * impresso na fatura: compra/encargo positivo, crédito/estorno negativo. */
export interface LinhaFatura {
  data: string; // "AAAA-MM-DD"
  descricaoOriginal: string;
  valorCentavos: number;
  natureza: NaturezaLinhaFatura;
  parcelaNumero: number | null;
  parcelaTotal: number | null;
  categoriaImpressa: string | null;
  ordemNoDia: number;
}

export interface LinhaIgnorada {
  descricao: string;
  valorCentavos: number | null;
  motivo: MotivoIgnorada;
}

/** Resultado de um parser de fatura. competencia = mês do vencimento impresso (RN-03). */
export interface FaturaLida {
  layout: BancoLayout;
  fechamento: string; // "AAAA-MM-DD"
  vencimento: string; // "AAAA-MM-DD"
  totalImpressoCentavos: number | null;
  finalCartao: string | null;
  linhas: LinhaFatura[];
  ignoradas: LinhaIgnorada[];
}

export function competenciaDaFatura(fatura: FaturaLida): string {
  return fatura.vencimento.slice(0, 7);
}

export type EstadoConferencia = "IGUAL" | "ARREDONDAMENTO" | "DIVERGENTE" | "SEM_TOTAL";

export interface ConferenciaFatura {
  somaMarcadasCentavos: number;
  totalImpressoCentavos: number | null;
  diferencaCentavos: number | null;
  estado: EstadoConferencia;
}

export type BancoLayout = "BB" | "ITAU" | "NUBANK" | "SANTANDER" | "BRADESCO" | "INTER" | "CSV_GENERICO" | "XP";

export type ExtratoParseResult = { tipo: "sucesso"; linhas: LinhaExtrato[] } | { tipo: "falha"; motivo: string };

export type FormatoDataCsv = "DMY" | "YMD";

/** Mapeamento de colunas de um CSV de layout desconhecido (US4 da specs/007), salvo por assinatura
 * de cabeçalho para não pedir de novo no próximo arquivo do mesmo layout. indiceValor OU as duas
 * colunas de débito/crédito, nunca as duas formas. */
export interface MapeamentoColunasCsv {
  assinaturaCabecalho: string;
  indiceData: number;
  indiceDescricao: number;
  indiceValor: number | null;
  indiceDebito: number | null;
  indiceCredito: number | null;
  formatoData: FormatoDataCsv;
}

export type FaturaParseResult = { tipo: "sucesso"; fatura: FaturaLida } | { tipo: "falha"; motivo: string };
