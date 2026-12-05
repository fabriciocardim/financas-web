import { parseMoneyToCents } from "../money-parser.js";
import { extrairMoneyCentavos } from "../parser-utils.js";
import type { ExtratoParseResult, FormatoDataCsv, LinhaExtrato, MapeamentoColunasCsv } from "../types.js";

/**
 * CSV de layout desconhecido, com mapeamento manual de colunas (US4, specs/007). Parser de CSV
 * próprio (RFC 4180 simplificado: aspas escapam vírgula/quebra de linha) em vez de dependência
 * externa — o formato é simples o bastante pra não precisar de biblioteca.
 */

export function lerCabecalhoCsv(texto: string): string[] {
  const primeiraLinha = texto.split("\n").find((l) => l.trim().length > 0);
  if (primeiraLinha == null) return [];
  return parseLinhaCsv(primeiraLinha, detectarDelimitador(primeiraLinha));
}

/** Assinatura estável de um cabeçalho, pra saber "é este mesmo layout de novo". */
export function assinaturaDoCabecalhoCsv(colunas: string[]): string {
  return colunas.map((c) => c.trim()).join("|");
}

export function parseExtratoCsv(texto: string, mapeamento: MapeamentoColunasCsv): ExtratoParseResult {
  const linhas = texto.split("\n").filter((l) => l.trim().length > 0);
  if (linhas.length <= 1) return { tipo: "sucesso", linhas: [] };
  const delimitador = detectarDelimitador(linhas[0]);

  const contadorPorDia = new Map<string, number>();
  const resultado: LinhaExtrato[] = [];

  for (const linhaCsv of linhas.slice(1)) {
    const campos = parseLinhaCsv(linhaCsv, delimitador);
    const dataOriginal = campos[mapeamento.indiceData]?.trim();
    if (dataOriginal == null) continue;
    const descricao = campos[mapeamento.indiceDescricao]?.trim();
    if (descricao == null) continue;
    const dataIso = converterData(dataOriginal, mapeamento.formatoData);
    if (dataIso == null) continue;

    const valor = valorDaLinha(campos, mapeamento);
    if (valor == null) continue;
    if (descricao.length === 0) continue;

    const ordem = (contadorPorDia.get(dataIso) ?? 0) + 1;
    contadorPorDia.set(dataIso, ordem);
    resultado.push({ data: dataIso, descricaoOriginal: descricao, valorCentavos: valor, ordemNoDia: ordem });
  }

  return { tipo: "sucesso", linhas: resultado };
}

function valorDaLinha(campos: string[], mapeamento: MapeamentoColunasCsv): number | null {
  const indiceValor = mapeamento.indiceValor;
  if (indiceValor != null) {
    const texto = campos[indiceValor]?.trim();
    if (texto == null) return null;
    return parseValorComSinalFlexivel(texto);
  }
  const debito = (campos[mapeamento.indiceDebito ?? -1] ?? "").trim();
  const credito = (campos[mapeamento.indiceCredito ?? -1] ?? "").trim();
  if (debito.length > 0) {
    const centavos = extrairMoneyCentavos(debito);
    if (centavos == null) return null;
    return -Math.abs(centavos);
  }
  if (credito.length > 0) {
    const centavos = extrairMoneyCentavos(credito);
    return centavos == null ? null : Math.abs(centavos);
  }
  return null;
}

/** Aceita "-123,45" (sinal no início) e "123,45-" (sinal no fim, US4 cenário 4). */
function parseValorComSinalFlexivel(texto: string): number | null {
  const negativoPorSufixo = texto.endsWith("-");
  const semSufixo = negativoPorSufixo ? texto.slice(0, -1).trim() : texto;
  const parsed = parseMoneyToCents(semSufixo);
  if (parsed == null) return null;
  return negativoPorSufixo ? -Math.abs(parsed) : parsed;
}

function converterData(texto: string, formato: FormatoDataCsv): string | null {
  const partes = texto.split(/[/-]/).map((p) => p.trim());
  if (partes.length !== 3) return null;
  if (formato === "DMY") {
    const [dia, mes, anoBruto] = partes;
    const ano = anoParaQuatroDigitos(anoBruto);
    if (ano == null) return null;
    return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
  }
  const [anoBruto, mes, dia] = partes;
  const ano = anoParaQuatroDigitos(anoBruto);
  if (ano == null) return null;
  return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
}

function anoParaQuatroDigitos(ano: string): string | null {
  if (ano.length === 4) return ano;
  if (ano.length === 2) return `20${ano}`;
  return null;
}

/**
 * CSV brasileiro com valor em vírgula decimal normalmente usa ";" como delimitador (senão a
 * vírgula do próprio valor quebraria o parsing) — convenção padrão do Excel em locale pt-BR.
 * Detecta pelo cabeçalho: mais ";" que "," -> ";"; senão "," (RFC 4180 "internacional").
 */
function detectarDelimitador(linhaCabecalho: string): string {
  const pontoEVirgula = (linhaCabecalho.match(/;/g) ?? []).length;
  const virgula = (linhaCabecalho.match(/,/g) ?? []).length;
  return pontoEVirgula > virgula ? ";" : ",";
}

function parseLinhaCsv(linha: string, delimitador: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let dentroDeAspas = false;
  let i = 0;
  while (i < linha.length) {
    const c = linha[i];
    if (c === '"' && dentroDeAspas && i + 1 < linha.length && linha[i + 1] === '"') {
      atual += '"';
      i++;
    } else if (c === '"') {
      dentroDeAspas = !dentroDeAspas;
    } else if (c === delimitador && !dentroDeAspas) {
      campos.push(atual);
      atual = "";
    } else {
      atual += c;
    }
    i++;
  }
  campos.push(atual);
  return campos;
}
