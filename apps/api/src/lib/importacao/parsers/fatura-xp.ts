import { normalizarTextoFatura, valorBr } from "../fatura-texto.js";
import type { FaturaParseResult, LinhaFatura, LinhaIgnorada } from "../types.js";
import { naturezaPelaDescricao, numerarOrdemNoDia } from "./fatura-comum.js";

const DATA_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const PARCELA_REGEX = /^(\d{1,2}) de (\d{1,2})$/;
const COLUNAS = ["Data", "Estabelecimento", "Portador", "Valor", "Parcela"];
const BOM = "﻿";
/** O BOM UTF-8 (EF BB BF) relido como Latin-1 e regravado em UTF-8 (alguns apps/compartilhamentos fazem isso). */
const BOM_ESTRAGADO = "ï»¿";

interface Registro {
  data: string;
  descricao: string;
  valorCentavos: number;
  parcela: [number, number] | null;
}

type Leitura = { ok: true; registros: Registro[] } | { ok: false; motivo: string };

function removePrefixo(texto: string, prefixo: string): string {
  return texto.startsWith(prefixo) ? texto.slice(prefixo.length) : texto;
}

/** Linhas não vazias com o número original (1-based), sem BOM e sem espaços nas pontas; a primeira é o cabeçalho. */
function linhasNumeradas(texto: string): [number, string][] {
  const semBom = removePrefixo(removePrefixo(normalizarTextoFatura(texto), BOM), BOM_ESTRAGADO);
  return semBom
    .split("\n")
    .map((l, i): [number, string] => [i + 1, l.trim()])
    .filter(([, l]) => l.length > 0);
}

/** Divide a linha em campos pelo delimitador, respeitando aspas ("R$ 1,00") e aspas duplas escapadas (""). */
function dividirCampos(linha: string, delimitador: string): string[] {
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

/** ";" ou "," se a linha, dividida por ele, tem exatamente as colunas da XP; null se não for o cabeçalho. */
function delimitadorDoCabecalho(linha: string): string | null {
  for (const delimitador of [";", ","]) {
    const campos = dividirCampos(linha, delimitador).map((c) => c.trim());
    if (campos.length === COLUNAS.length && campos.every((lido, i) => lido.toLowerCase() === COLUNAS[i].toLowerCase())) {
      return delimitador;
    }
  }
  return null;
}

function lerRegistro(linha: string, delimitador: string): Registro | null {
  const campos = dividirCampos(linha, delimitador);
  if (campos.length !== COLUNAS.length) return null;
  const dataMatch = DATA_REGEX.exec(campos[0].trim());
  if (!dataMatch) return null;
  const data = `${dataMatch[3]}-${dataMatch[2]}-${dataMatch[1]}`;
  const valor = valorBr(campos[3]);
  if (valor == null) return null;
  const descricao = campos[1].trim();
  if (descricao.length === 0) return null;
  const parcelaMatch = PARCELA_REGEX.exec(campos[4].trim());
  let parcela: [number, number] | null = null;
  if (parcelaMatch) {
    const numero = Number(parcelaMatch[1]);
    const total = Number(parcelaMatch[2]);
    if (numero >= 1 && numero <= total) parcela = [numero, total];
  }
  return { data, descricao, valorCentavos: valor, parcela };
}

function lerRegistros(texto: string): Leitura {
  const numeradas = linhasNumeradas(texto);
  const delimitador = numeradas.length > 0 ? delimitadorDoCabecalho(numeradas[0][1]) : null;
  if (delimitador == null) {
    return { ok: false, motivo: `O arquivo não tem o cabeçalho do CSV da fatura da XP (${COLUNAS.join(", ")}).` };
  }
  const registros: Registro[] = [];
  for (const [numero, linha] of numeradas.slice(1)) {
    // Nunca ecoa o conteúdo da linha na mensagem (dados pessoais): só o número.
    const registro = lerRegistro(linha, delimitador);
    if (!registro) return { ok: false, motivo: `Não consegui ler a linha ${numero} do CSV da fatura da XP.` };
    registros.push(registro);
  }
  return { ok: true, registros };
}

/** O texto é um CSV da XP: a primeira linha não vazia é o cabeçalho esperado, com ";" ou "," (com ou sem BOM). */
export function reconheceFaturaXP(texto: string): boolean {
  const numeradas = linhasNumeradas(texto);
  return numeradas.length > 0 && delimitadorDoCabecalho(numeradas[0][1]) != null;
}

/** Data ("AAAA-MM-DD") da compra mais recente do arquivo, usada para sugerir a competência; null sem linhas válidas. */
export function ultimaDataFaturaXP(texto: string): string | null {
  const leitura = lerRegistros(texto);
  if (!leitura.ok || leitura.registros.length === 0) return null;
  return leitura.registros.reduce((max, r) => (r.data > max ? r.data : max), leitura.registros[0].data);
}

/**
 * Fatura da XP em CSV (o PDF da XP é uma imagem, sem texto): colunas Data, Estabelecimento,
 * Portador, Valor, Parcela, valor "R$ 1.234,56", parcela "N de M" ou "-". A XP já exportou com ";"
 * e com "," (neste caso o valor vem entre aspas): o separador é detectado pelo cabeçalho e as
 * aspas são respeitadas. O arquivo não traz fechamento, vencimento nem total, então as datas vêm
 * de fora (parâmetros) e a conferência do total fica "sem total". A linha de pagamento da fatura
 * anterior ("Pagamentos Validos Normais", valor negativo) é ignorada; o "Portador" não é usado (o
 * membro é o titular).
 */
export function parseFaturaXP(texto: string, fechamento: string, vencimento: string): FaturaParseResult {
  const leitura = lerRegistros(texto);
  if (!leitura.ok) return { tipo: "falha", motivo: leitura.motivo };
  if (leitura.registros.length === 0) {
    return { tipo: "falha", motivo: "O CSV da fatura da XP não tem nenhuma linha de lançamento." };
  }

  const linhas: LinhaFatura[] = [];
  const ignoradas: LinhaIgnorada[] = [];
  for (const r of leitura.registros) {
    if (r.valorCentavos < 0 && r.descricao.toLowerCase().startsWith("pagamento")) {
      ignoradas.push({ descricao: r.descricao, valorCentavos: r.valorCentavos, motivo: "PAGAMENTO_ANTERIOR" });
    } else {
      linhas.push({
        data: r.data,
        descricaoOriginal: r.descricao,
        valorCentavos: r.valorCentavos,
        natureza: naturezaPelaDescricao(r.descricao, r.valorCentavos),
        parcelaNumero: r.parcela ? r.parcela[0] : null,
        parcelaTotal: r.parcela ? r.parcela[1] : null,
        categoriaImpressa: null,
        ordemNoDia: 0,
      });
    }
  }
  return {
    tipo: "sucesso",
    fatura: {
      layout: "XP",
      fechamento,
      vencimento,
      totalImpressoCentavos: null,
      finalCartao: null,
      linhas: numerarOrdemNoDia(linhas),
      ignoradas,
    },
  };
}
