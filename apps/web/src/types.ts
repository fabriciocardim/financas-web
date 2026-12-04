export type TipoGrupo = "RENDA" | "DESPESA";
export type NaturezaCategoria = "FIXA" | "VARIAVEL" | "EVENTUAL";
export type RecorrenciaCategoria = "MENSAL" | "ANUAL" | "NENHUMA";
export type TipoConta = "CORRENTE" | "POUPANCA" | "INVESTIMENTO" | "PREVIDENCIA" | "ESPECIE";
export type TipoLancamento = "RECEITA" | "DESPESA" | "TRANSFERENCIA" | "PAGAMENTO_FATURA" | "AJUSTE";
export type TipoAtivo = "IMOVEL" | "VEICULO" | "BEM_MOVEL" | "OUTRO";

export interface Membro {
  id: string;
  nome: string;
  prefixo: string;
}

export interface Grupo {
  id: string;
  nome: string;
  tipo: TipoGrupo;
  ordem: number;
  categorias: Categoria[];
}

export interface Categoria {
  id: string;
  nome: string;
  grupoId: string;
  natureza: NaturezaCategoria;
  recorrencia: RecorrenciaCategoria;
  diaEsperado: number | null;
  arquivada: boolean;
  grupo?: Grupo;
}

export interface Conta {
  id: string;
  nome: string;
  instituicao: string | null;
  tipo: TipoConta;
  titularId: string;
  titular?: Membro;
  liquidezUsoImediato: boolean;
  saldoInicialCentavos: number;
  saldoInicialData: string;
  ativa: boolean;
  apareceNoPatrimonio: boolean;
  saldoAtualCentavos?: number;
}

export interface Cartao {
  id: string;
  nome: string;
  bandeira: string | null;
  final4: string | null;
  titularId: string;
  titular?: Membro;
  diaFechamento: number;
  diaVencimento: number;
  contaPagamentoId: string;
  contaPagamento?: Conta;
  limiteCentavos: number | null;
  ativo: boolean;
}

export interface Lancamento {
  id: string;
  data: string;
  competencia: string;
  descricaoOriginal: string | null;
  descricao: string;
  valorCentavos: number;
  tipo: TipoLancamento;
  categoriaId: string | null;
  categoria?: Categoria | null;
  contaId: string | null;
  conta?: Conta | null;
  cartaoId: string | null;
  cartao?: Cartao | null;
  membroId: string;
  membro?: Membro;
  origem: "MANUAL" | "IMPORTACAO";
  parcelaNumero: number | null;
  parcelaTotal: number | null;
  grupoParcelamentoId: string | null;
  estornoDeId: string | null;
  observacao: string | null;
  transferenciaId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type StatusFatura = "ABERTA" | "FECHADA" | "PAGA";

export interface ResumoFatura {
  cartaoId: string;
  competencia: string;
  fechamento: string;
  vencimento: string;
  totalCentavos: number;
  status: StatusFatura;
}

export interface OrcamentoItem {
  id: string;
  ano: number;
  mes: number;
  categoriaId: string;
  valorCentavos: number;
  sobrescrito: boolean;
}

export interface ValorPorGrupo {
  chave: string;
  rotulo: string;
  receitaCentavos: number;
  despesaCentavos: number;
  categoriaId?: string | null;
}

export interface DashboardMensal {
  mes: string;
  saldoDoMes: number;
  saldoAcumulado: number;
  saldoEmContas: number | null;
  totalReceita: number;
  totalDespesa: number;
  receitas: { porCategoria: ValorPorGrupo[]; porMembro: ValorPorGrupo[]; porConta: ValorPorGrupo[] };
  despesas: { porCategoria: ValorPorGrupo[]; porMembro: ValorPorGrupo[]; porConta: ValorPorGrupo[] };
}

export interface DashboardAnualGrupo {
  grupoId: string;
  nome: string;
  tipo: TipoGrupo;
  ordem: number;
  categorias: ValorPorGrupo[];
}

export interface DashboardAnual {
  ano: number;
  acumulado: number;
  despesaAno: number;
  receitaAno: number;
  grupos: DashboardAnualGrupo[];
}

export interface AvaliacaoAtivo {
  id: string;
  ativoId: string;
  competencia: string;
  valorCentavos: number;
}

export interface Ativo {
  id: string;
  tipo: TipoAtivo;
  nome: string;
  titularId: string;
  titular?: Membro;
  valorAquisicaoCentavos: number;
  dataAquisicao: string;
  arquivado: boolean;
}

export interface ContaComSaldo {
  conta: Conta;
  saldoCentavos: number;
  divergenciaCentavos: number | null;
  conferida: boolean;
}

export interface GrupoPorTitular {
  titularId: string;
  titularNome: string;
  itens: ContaComSaldo[];
}

export interface ResumoPatrimonio {
  mes: string;
  contasPorTitular: GrupoPorTitular[];
  investimentosPorTitular: GrupoPorTitular[];
  bens: { ativo: Ativo; valorCentavos: number }[];
  passivos: (ResumoFatura & { cartaoNome: string })[];
  patrimonioLiquido: number;
}
