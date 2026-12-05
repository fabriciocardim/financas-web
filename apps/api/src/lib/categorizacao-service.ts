import { prisma } from "../prisma.js";
import { DICIONARIO_POR_PALAVRA_CHAVE } from "./dicionario-categorizacao.js";
import { contemTolerandoTruncamento, normalizar } from "./importacao/normalizador.js";
import type { ConfiancaSugestao, OrigemRegra } from "./enums.js";

const OCORRENCIAS_PARA_APRENDER = 3;

export interface SugestaoCategoria {
  categoriaId: string;
  confianca: ConfiancaSugestao;
}

export function regexValida(padrao: string): boolean {
  try {
    new RegExp(padrao);
    return true;
  } catch {
    return false;
  }
}

async function categoriaAtiva(id: string): Promise<boolean> {
  const categoria = await prisma.categoria.findUnique({ where: { id } });
  return categoria != null && !categoria.arquivada;
}

async function porRegra(normalizado: string): Promise<string | null> {
  const regras = await prisma.regraCategorizacao.findMany({
    orderBy: [{ prioridade: "desc" }, { id: "desc" }],
  });
  for (const regra of regras) {
    if (!regexValida(regra.padrao)) continue;
    if (new RegExp(regra.padrao, "i").test(normalizado)) return regra.categoriaId;
  }
  return null;
}

async function porHistorico(normalizado: string): Promise<string | null> {
  const lancamentos = await prisma.lancamento.findMany({
    where: { categoriaId: { not: null } },
    select: { categoriaId: true, descricao: true },
  });
  const contagem = new Map<string, number>();
  for (const l of lancamentos) {
    if (!l.categoriaId || normalizar(l.descricao) !== normalizado) continue;
    contagem.set(l.categoriaId, (contagem.get(l.categoriaId) ?? 0) + 1);
  }
  let melhor: string | null = null;
  let maiorContagem = 0;
  for (const [categoriaId, total] of contagem) {
    if (total > maiorContagem) {
      maiorContagem = total;
      melhor = categoriaId;
    }
  }
  return melhor;
}

// 032 (achado validando extrato real do Itaú): o banco trunca a palavra-chave do dicionário
// ("COELBA" -> "COELB"); `contemTolerandoTruncamento` tolera até 2 caracteres cortados do final.
async function porDicionario(normalizado: string): Promise<string | null> {
  const entrada = Object.entries(DICIONARIO_POR_PALAVRA_CHAVE).find(([palavra]) =>
    contemTolerandoTruncamento(normalizado, palavra),
  );
  if (!entrada) return null;
  const categoria = await prisma.categoria.findFirst({ where: { nome: entrada[1] } });
  return categoria?.id ?? null;
}

/**
 * FR-002, cadeia RN-10: regra (ALTA) → histórico (MEDIA) → dicionário (MEDIA) → null. Uma
 * categoria arquivada nunca é sugerida, mesmo que a cadeia resolvesse para ela.
 */
export async function sugerir(descricaoOriginal: string): Promise<SugestaoCategoria | null> {
  const normalizado = normalizar(descricaoOriginal);

  const porRegraId = await porRegra(normalizado);
  const sugestao: SugestaoCategoria | null = porRegraId
    ? { categoriaId: porRegraId, confianca: "ALTA" }
    : await (async () => {
        const historicoId = await porHistorico(normalizado);
        if (historicoId) return { categoriaId: historicoId, confianca: "MEDIA" as const };
        const dicionarioId = await porDicionario(normalizado);
        return dicionarioId ? { categoriaId: dicionarioId, confianca: "MEDIA" as const } : null;
      })();

  if (!sugestao) return null;
  return (await categoriaAtiva(sugestao.categoriaId)) ? sugestao : null;
}

/** Lança erro se `padrao` não compilar como regex. */
export async function criarRegra(dados: {
  padrao: string;
  categoriaId: string;
  prioridade: number;
  origem: OrigemRegra;
}) {
  if (!regexValida(dados.padrao)) throw new Error(`Padrão de regra inválido como regex: ${dados.padrao}`);
  return prisma.regraCategorizacao.create({
    data: { padrao: dados.padrao, categoriaId: dados.categoriaId, prioridade: dados.prioridade, origem: dados.origem },
  });
}

/** FR-004/RN-11. Devolve se uma regra aprendida nova foi criada nesta chamada. */
export async function registrarUsoEAprenderSeNecessario(descricaoOriginal: string, categoriaId: string): Promise<boolean> {
  const normalizado = normalizar(descricaoOriginal);
  const lancamentos = await prisma.lancamento.findMany({
    where: { categoriaId },
    select: { descricao: true },
  });
  const ocorrencias = lancamentos.filter((l) => normalizar(l.descricao) === normalizado).length;
  if (ocorrencias < OCORRENCIAS_PARA_APRENDER) return false;

  const padraoAprendido = escapeRegex(normalizado);
  const existente = await prisma.regraCategorizacao.findFirst({ where: { padrao: padraoAprendido } });
  if (existente) return false;

  await criarRegra({ padrao: padraoAprendido, categoriaId, prioridade: 0, origem: "APRENDIDA" });
  return true;
}

function escapeRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
