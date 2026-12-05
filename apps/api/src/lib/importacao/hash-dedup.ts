import { normalizar } from "./normalizador.js";
import type { LinhaExtrato, LinhaFatura } from "./types.js";

/**
 * RN-09: `hash = conta + data + valor + descrição normalizada + ordem da linha no dia`. Não é um
 * hash criptográfico — uma string composta determinística já satisfaz a fórmula da PRD.
 */
export function calcularHashExtrato(contaId: string, linha: LinhaExtrato): string {
  const descricaoNormalizada = normalizar(linha.descricaoOriginal);
  return `${contaId}|${linha.data}|${linha.valorCentavos}|${descricaoNormalizada}|${linha.ordemNoDia}`;
}

/** RN-09 para fatura (specs/039): cartão + competência + data + valor + descrição normalizada +
 * ordem entre repetições idênticas. A competência entra porque uma fatura reemitida mantém as
 * mesmas linhas. */
export function calcularHashFatura(cartaoId: string, competencia: string, linha: LinhaFatura): string {
  const descricaoNormalizada = normalizar(linha.descricaoOriginal);
  return `${cartaoId}|${competencia}|${linha.data}|${linha.valorCentavos}|${descricaoNormalizada}|${linha.ordemNoDia}`;
}

/** Chave do arquivo inteiro — bloqueia reimportar o mesmo arquivo por engano. */
export function calcularHashArquivo(textoCompleto: string): string {
  let h = 1125899906842597n; // FNV-offset-like seed, só precisa ser estável, não criptográfico
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < textoCompleto.length; i++) {
    h = (31n * h + BigInt(textoCompleto.charCodeAt(i))) & mask;
  }
  return h.toString(16);
}
