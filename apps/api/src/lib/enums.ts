export const TIPO_GRUPO = ["RENDA", "DESPESA"] as const;
export type TipoGrupo = (typeof TIPO_GRUPO)[number];

export const NATUREZA_CATEGORIA = ["FIXA", "VARIAVEL", "EVENTUAL"] as const;
export type NaturezaCategoria = (typeof NATUREZA_CATEGORIA)[number];

export const RECORRENCIA_CATEGORIA = ["MENSAL", "ANUAL", "NENHUMA"] as const;
export type RecorrenciaCategoria = (typeof RECORRENCIA_CATEGORIA)[number];

export const TIPO_CONTA = [
  "CORRENTE",
  "POUPANCA",
  "INVESTIMENTO",
  "PREVIDENCIA",
  "ESPECIE",
] as const;
export type TipoConta = (typeof TIPO_CONTA)[number];

export const TIPO_LANCAMENTO = [
  "RECEITA",
  "DESPESA",
  "TRANSFERENCIA",
  "PAGAMENTO_FATURA",
  "AJUSTE",
] as const;
export type TipoLancamento = (typeof TIPO_LANCAMENTO)[number];

export const ORIGEM_LANCAMENTO = ["MANUAL", "IMPORTACAO"] as const;
export type OrigemLancamento = (typeof ORIGEM_LANCAMENTO)[number];

export const TIPO_ATIVO = ["IMOVEL", "VEICULO", "BEM_MOVEL", "OUTRO"] as const;
export type TipoAtivo = (typeof TIPO_ATIVO)[number];

export const ORIGEM_REGRA = ["USUARIO", "APRENDIDA"] as const;
export type OrigemRegra = (typeof ORIGEM_REGRA)[number];

export const CONFIANCA_SUGESTAO = ["ALTA", "MEDIA"] as const;
export type ConfiancaSugestao = (typeof CONFIANCA_SUGESTAO)[number];
