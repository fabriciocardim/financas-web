import type { LinhaFatura, NaturezaLinhaFatura } from "../types.js";

/** Valor impresso com R$ opcional, sinal opcional (antes ou depois do R$) e milhar ".". */
export const VALOR_FATURA = String.raw`-?\s*(?:R\$\s*)?-?\d{1,3}(?:\.\d{3})*,\d{2}`;

const PALAVRAS_DE_ENCARGO = /\b(ANUIDADE|IOF|JUROS|MULTA|TARIFA|ENCARGO|MORA)\b/i;

/** Anuidade, IOF, juros, multa e tarifa são encargo do cartão (FR-012); o resto é compra. Crédito é por sinal. */
export function naturezaPelaDescricao(descricao: string, valorCentavos: number): NaturezaLinhaFatura {
  if (valorCentavos < 0) return "CREDITO";
  if (PALAVRAS_DE_ENCARGO.test(descricao)) return "ENCARGO";
  return "COMPRA";
}

/**
 * Numera as repetições idênticas (mesma data, descrição e valor) dentro da fatura: a 1ª tem ordem
 * 0, a 2ª 1… Entra no hash de deduplicação (RN-09) para duas compras iguais no mesmo dia não
 * colidirem.
 */
export function numerarOrdemNoDia(linhas: LinhaFatura[]): LinhaFatura[] {
  const vistas = new Map<string, number>();
  return linhas.map((linha) => {
    const chave = `${linha.data}|${linha.descricaoOriginal}|${linha.valorCentavos}`;
    const ordem = vistas.get(chave) ?? 0;
    vistas.set(chave, ordem + 1);
    return { ...linha, ordemNoDia: ordem };
  });
}
