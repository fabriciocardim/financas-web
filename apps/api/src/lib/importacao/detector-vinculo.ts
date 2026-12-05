import { avancar } from "../competencia.js";
import { contemTolerandoTruncamento } from "./normalizador.js";
import type { LinhaExtrato } from "./types.js";

export interface CartaoRef {
  id: string;
  nome: string;
  ativo: boolean;
}
export interface ContaRef {
  id: string;
}
export interface MembroRef {
  nome: string;
}
export interface LancamentoCandidato {
  id: string;
  data: string;
  valorCentavos: number;
  contaId: string | null;
}

const PALAVRA_FATURA = /\bFATURA\b/i;
const TAMANHO_MINIMO_PALAVRA = 3;
const SEPARADOR_DE_PALAVRAS = /[^\p{L}\p{N}]+/u;

/**
 * Emissor de cartão reconhecível no débito da fatura mesmo sem a palavra "fatura" (achado no
 * extrato real do Itaú: "PIX QRS NU PAGAMENT13/10", "PAG BOLETO BANCO XP S.A"): marcadores no
 * histórico do extrato e nomesDoCartao, palavras que o nome do cartão cadastrado deve ter. Só
 * emissores cujo nome no extrato quase sempre é o cartão — "BANCO DO BRASIL" ou "ITAU" num boleto
 * não dizem que é fatura.
 */
interface Emissor {
  marcadores: string[];
  nomesDoCartao: Set<string>;
}

const EMISSORES: Emissor[] = [
  { marcadores: ["NU PAGAMENT", "NUBANK", "NU FINANCEIRA"], nomesDoCartao: new Set(["NUBANK", "NU"]) },
  { marcadores: ["BANCO XP", "XP INVESTIMENTOS", "XP CARTAO", "XPCARD"], nomesDoCartao: new Set(["XP"]) },
];

/** Meses vizinhos aceitos ao casar o valor com o total de uma fatura: paga-se no mês do vencimento ou perto dele. */
const MESES_DE_TOLERANCIA = 1;

/** Fatura de `cartao` na `competencia` ainda não paga, com o `totalCentavos` (negativo, como as compras) que um débito pagaria. */
export interface FaturaEmAberto {
  cartao: CartaoRef;
  competencia: string;
  totalCentavos: number;
}

/** Sugestão de que a linha paga a fatura de `cartao`. `porValor`: o valor bate com o total de uma
 * fatura em aberto, e então `competencia` diz qual é; pelo texto (palavra "fatura" ou emissor),
 * `competencia` é null e vale a do mês do pagamento. */
export interface SugestaoFatura {
  cartao: CartaoRef;
  competencia: string | null;
  porValor: boolean;
}

/** Resultado de sugerirTransferencia. `conta` é null quando a sugestão veio só do nome de um
 * Membro na descrição (nenhum lançamento correspondente achado ainda nas outras contas) — nesse
 * caso o usuário escolhe a conta manualmente. `lancamentoParaSubstituir` é não-nulo só quando
 * achou por valor oposto/mesma data — é o lançamento já existente na conta vinculada que a
 * transferência aceita deve substituir (evita duplicidade). */
export interface SugestaoTransferencia {
  conta: ContaRef | null;
  lancamentoParaSubstituir: LancamentoCandidato | null;
}

function palavrasSignificativas(texto: string): Set<string> {
  return new Set(
    texto
      .toUpperCase()
      .split(/\s+/)
      .filter((p) => p.length >= TAMANHO_MINIMO_PALAVRA),
  );
}

function palavrasDoNome(nome: string): Set<string> {
  return new Set(
    nome
      .toUpperCase()
      .split(SEPARADOR_DE_PALAVRAS)
      .filter((p) => p.length > 0),
  );
}

/** Descrição cita "fatura" e compartilha alguma palavra significativa com o nome de um cartão
 * ativo cadastrado — ex.: linha "FATURA ITAU PERSON MC BLACK" bate com cartão "Itaú Black". */
export function sugerirFatura(linha: LinhaExtrato, cartoes: CartaoRef[]): CartaoRef | null {
  if (!mencionaFatura(linha)) return null;
  const palavrasDaLinha = palavrasSignificativas(linha.descricaoOriginal);
  return cartoes.filter((c) => c.ativo).find((cartao) => [...palavrasSignificativas(cartao.nome)].some((p) => palavrasDaLinha.has(p))) ?? null;
}

/** A descrição citar "fatura" já é sinal suficiente de que é um pagamento de cartão de crédito,
 * mesmo quando o nome do cartão não bate com nenhuma palavra da descrição (sugerirFatura retorna
 * null nesse caso) — usado pra oferecer a escolha manual do cartão em vez de deixar a linha cair
 * como uma despesa comum sem nenhum sinal. */
export function mencionaFatura(linha: LinhaExtrato): boolean {
  return PALAVRA_FATURA.test(linha.descricaoOriginal);
}

function emissorDaSaida(linha: LinhaExtrato): Emissor | null {
  if (linha.valorCentavos >= 0) return null;
  const descricao = linha.descricaoOriginal.toUpperCase();
  return EMISSORES.find((emissor) => emissor.marcadores.some((m) => descricao.includes(m))) ?? null;
}

function porValor(linha: LinhaExtrato, faturasEmAberto: FaturaEmAberto[]): FaturaEmAberto | null {
  if (linha.valorCentavos >= 0) return null;
  const mes = linha.data.slice(0, 7);
  const mesesProximos = new Set<string>();
  for (let i = -MESES_DE_TOLERANCIA; i <= MESES_DE_TOLERANCIA; i++) mesesProximos.add(avancar(mes, i));
  const candidatos = faturasEmAberto.filter(
    (f) => f.cartao.ativo && mesesProximos.has(f.competencia) && f.totalCentavos === linha.valorCentavos,
  );
  return candidatos.length === 1 ? candidatos[0] : null;
}

/**
 * Pagamento de fatura, na ordem de confiança: (1) a saída é igual ao total de uma única fatura em
 * aberto de mês próximo; (2) a descrição cita "fatura" e uma palavra do nome do cartão
 * (sugerirFatura); (3) a saída cita um emissor conhecido e um único cartão ativo tem o nome dele.
 * Sem nada disso, null.
 */
export function sugerirPagamentoFatura(linha: LinhaExtrato, cartoes: CartaoRef[], faturasEmAberto: FaturaEmAberto[]): SugestaoFatura | null {
  const porValorEncontrada = porValor(linha, faturasEmAberto);
  if (porValorEncontrada) return { cartao: porValorEncontrada.cartao, competencia: porValorEncontrada.competencia, porValor: true };

  const porTexto = sugerirFatura(linha, cartoes);
  if (porTexto) return { cartao: porTexto, competencia: null, porValor: false };

  const emissor = emissorDaSaida(linha);
  if (!emissor) return null;
  const doEmissor = cartoes.filter((c) => c.ativo && [...palavrasDoNome(c.nome)].some((p) => emissor.nomesDoCartao.has(p)));
  return doEmissor.length === 1 ? { cartao: doEmissor[0], competencia: null, porValor: false } : null;
}

/** Cita "fatura" ou é uma saída para um emissor de cartão conhecido: vale oferecer a escolha manual do cartão. */
export function parecePagamentoDeCartao(linha: LinhaExtrato): boolean {
  return mencionaFatura(linha) || emissorDaSaida(linha) != null;
}

/**
 * Existe, entre outra conta própria, um lançamento do mesmo dia com o valor exatamente oposto
 * (uma saída aqui = uma entrada lá, ou vice-versa)? Sugere a conta de destino/origem provável,
 * junto do lançamento que a transferência aceita deveria substituir (evita duplicidade). Sem
 * candidato por valor, tenta achar o nome de um Membro cadastrado na descrição — padrão comum de
 * PIX entre membros da família — e sugere Transferência sem conta/lançamento definidos ainda
 * (usuário escolhe a conta na revisão).
 */
export function sugerirTransferencia(
  linha: LinhaExtrato,
  outrasContas: ContaRef[],
  lancamentosCandidatos: LancamentoCandidato[],
  membros: MembroRef[] = [],
): SugestaoTransferencia | null {
  const candidato = lancamentosCandidatos.find((c) => c.data === linha.data && c.valorCentavos === -linha.valorCentavos);
  if (candidato) {
    const conta = outrasContas.find((c) => c.id === candidato.contaId);
    if (!conta) return null;
    return { conta, lancamentoParaSubstituir: candidato };
  }
  const descricaoMaiuscula = linha.descricaoOriginal.toUpperCase();
  if (!descricaoMaiuscula.includes("PIX")) return null;
  // O banco trunca o nome colado na data ("FABRICIO" virou "FABRICI21/09", sem espaço) —
  // `includes` puro nunca batia com o nome completo do Membro nesse caso, exatamente o cenário
  // mais comum (PIX entre contas do próprio titular). contemTolerandoTruncamento tolera até 2
  // caracteres cortados.
  const achou = membros.some((m) => contemTolerandoTruncamento(descricaoMaiuscula, m.nome));
  if (!achou) return null;
  return { conta: null, lancamentoParaSubstituir: null };
}
