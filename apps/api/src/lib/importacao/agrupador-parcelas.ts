import { normalizar } from "./normalizador.js";

export interface DescricaoComParcela {
  descricao: string;
  numero: number | null;
  total: number | null;
}

const TOKEN_PARC = /\bPARC\s+(\d{1,2})\/(\d{1,2})\b/i;
const TOKEN_PARCELA = /\s*-?\s*\bParcela\s+(\d{1,2})\/(\d{1,2})\s*$/i;
const PALAVRA_PARCELA = /\b(PARCELA|PARC)\b/gi;

/**
 * Parcelas da fatura (specs/039): `PARC nn/NN` (BB, inclui `TIT-PARC 10/12`), `Parcela n/N` no fim
 * da descrição (Nubank) e a descrição sem o token, usada para comparar uma parcela com a anterior
 * (a descrição muda só no número da parcela). O `nn/NN` solto antes do valor (Itaú) é lido pelo
 * próprio parser do Itaú, que conhece a posição dele na linha.
 */
export function extrairParcela(descricao: string): DescricaoComParcela {
  const achado = TOKEN_PARCELA.exec(descricao) ?? TOKEN_PARC.exec(descricao);
  if (!achado) return { descricao, numero: null, total: null };
  const numero = Number(achado[1]);
  const total = Number(achado[2]);
  if (numero < 1 || total < 1 || numero > total) return { descricao, numero: null, total: null };
  const semToken = (descricao.slice(0, achado.index) + descricao.slice(achado.index + achado[0].length))
    .replace(/\s{2,}/g, " ")
    .trim();
  return { descricao: semToken, numero, total };
}

/** Chave de comparação entre parcelas do mesmo parcelamento: maiúsculas, sem token, sem datas/códigos. */
export function descricaoParaComparar(descricao: string): string {
  const semToken = extrairParcela(descricao).descricao;
  return normalizar(semToken.replace(PALAVRA_PARCELA, " "));
}
