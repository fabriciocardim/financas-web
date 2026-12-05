import { randomUUID } from "node:crypto";
import { prisma } from "../prisma.js";
import { avancar, deConta, datasDaFatura, nomeMes } from "./competencia.js";
import { formatCentavosBRL } from "./money.js";
import { sugerir as sugerirCategoria } from "./categorizacao-service.js";
import { categoriaDoApp, ehCartaoDeCredito } from "./mapa-categoria-impressa.js";
import { descricaoParaComparar } from "./importacao/agrupador-parcelas.js";
import { encontrarDuplicataSimilar } from "./importacao/detector-duplicata-similar.js";
import { calcularHashFatura } from "./importacao/hash-dedup.js";
import { normalizar } from "./importacao/normalizador.js";
import type { FaturaLida, LinhaFatura } from "./importacao/types.js";

const TOLERANCIA_PARCELA_CENTAVOS = 5;
const PREFIXO_ESTORNO = /^\s*ESTORNO\s+(DE\s+)?/i;

export interface ItemPreviewFatura {
  linha: LinhaFatura;
  hash: string;
  jaImportada: boolean;
  duplicataSimilar: { id: string; data: string } | null;
  ligaAoParcelamento: boolean;
  categoriaInicial: string | null;
  incluida: boolean;
}

export interface PreviewFatura {
  fatura: FaturaLida;
  competencia: string;
  itens: ItemPreviewFatura[];
  avisos: string[];
}

function competenciaDe(fatura: FaturaLida): string {
  return fatura.vencimento.slice(0, 7);
}

/** RN-11/039: regra/histórico/dicionário → categoria impressa pelo banco → "Tarifas Bancárias" se
 * encargo → nenhuma. Nunca "Cartão de crédito" (RN-02/RN-16). */
export async function sugerirCategoriaFatura(linha: LinhaFatura): Promise<string | null> {
  const porRegra = (await sugerirCategoria(linha.descricaoOriginal))?.categoriaId ?? null;
  let candidata = porRegra;
  if (!candidata) {
    const categoriasAtivas = await prisma.categoria.findMany({ where: { arquivada: false } });
    candidata = categoriaDoApp(linha.categoriaImpressa, categoriasAtivas);
  }
  if (!candidata && linha.natureza === "ENCARGO") {
    const tarifas = await prisma.categoria.findFirst({ where: { arquivada: false, nome: { equals: "Tarifas Bancárias" } } });
    candidata = tarifas?.id ?? null;
  }
  if (!candidata) return null;
  const categoria = await prisma.categoria.findUnique({ where: { id: candidata } });
  return categoria && ehCartaoDeCredito(categoria.nome) ? null : candidata;
}

/** Valor líquido que a categoria "Cartão de crédito" já tem na competência (legado migrado da
 * planilha, RN-16); null quando não há nada — só aviso, nunca zera. */
export async function valorLegadoCartaoDeCredito(competencia: string): Promise<number | null> {
  const categorias = await prisma.categoria.findMany();
  const categoriaCartao = categorias.find((c) => ehCartaoDeCredito(c.nome));
  if (!categoriaCartao) return null;
  const lancamentos = await prisma.lancamento.findMany({
    where: { categoriaId: categoriaCartao.id, competencia, tipo: "DESPESA" },
  });
  const soma = lancamentos.reduce((acc, l) => acc + l.valorCentavos, 0);
  return soma === 0 ? null : soma;
}

/** RN-09/039: importação ativa (não cancelada) desse arquivo, para avisar antes de reimportar. */
export async function importacaoAtivaDoArquivo(hashArquivo: string) {
  return prisma.importacao.findFirst({ where: { hashArquivo, status: "CONCLUIDA", tipo: "FATURA" } });
}

type Cliente = typeof prisma | Parameters<Parameters<(typeof prisma)["$transaction"]>[0]>[0];

/** 039/R8: parcela anterior (mesma descrição de comparação, valor ±5 centavos) no cartão, se já registrada. */
async function parcelaAnterior(db: Cliente, cartaoId: string, linha: LinhaFatura) {
  const numero = linha.parcelaNumero;
  const total = linha.parcelaTotal;
  if (numero == null || total == null || numero <= 1) return null;
  const chave = descricaoParaComparar(linha.descricaoOriginal);
  const candidatas = await db.lancamento.findMany({ where: { cartaoId, parcelaTotal: total, parcelaNumero: numero - 1 } });
  return (
    candidatas.find(
      (c) => descricaoParaComparar(c.descricao) === chave && Math.abs(Math.abs(c.valorCentavos) - Math.abs(linha.valorCentavos)) <= TOLERANCIA_PARCELA_CENTAVOS,
    ) ?? null
  );
}

function descricaoSemEstorno(descricao: string): string {
  return normalizar(descricao.replace(PREFIXO_ESTORNO, ""));
}

/** R7: compra original do estorno no mesmo cartão (competência da fatura e as 2 anteriores), mesmo valor absoluto. */
async function compraOriginal(db: Cliente, cartaoId: string, competencia: string, linha: LinhaFatura) {
  const chave = descricaoSemEstorno(linha.descricaoOriginal);
  for (let voltar = 0; voltar <= 2; voltar++) {
    const competenciaAlvo = avancar(competencia, -voltar);
    const candidatas = await db.lancamento.findMany({ where: { cartaoId, competencia: competenciaAlvo, tipo: "DESPESA" } });
    const achado = candidatas.find(
      (c) => c.valorCentavos < 0 && Math.abs(c.valorCentavos) === Math.abs(linha.valorCentavos) && descricaoSemEstorno(c.descricao) === chave,
    );
    if (achado) return achado;
  }
  return null;
}

/** Espelha montarPreVisualizacao de ImportacaoFaturaScreen.kt. */
export async function montarPreviewFatura(
  cartaoId: string,
  fatura: FaturaLida,
  origemCsv: boolean,
): Promise<PreviewFatura> {
  const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: cartaoId } });
  const competencia = competenciaDe(fatura);
  const existentes = await prisma.lancamento.findMany({ where: { cartaoId, competencia } });

  const itens: ItemPreviewFatura[] = [];
  for (const linha of fatura.linhas) {
    const hash = calcularHashFatura(cartaoId, competencia, linha);
    const jaImportada = (await prisma.lancamento.findFirst({ where: { hashDedup: hash } })) != null;
    const duplicataSimilar = jaImportada ? null : encontrarDuplicataSimilar(linha.data, -linha.valorCentavos, existentes);
    itens.push({
      linha,
      hash,
      jaImportada,
      duplicataSimilar: duplicataSimilar ? { id: duplicataSimilar.id, data: duplicataSimilar.data.toISOString().slice(0, 10) } : null,
      ligaAoParcelamento: (await parcelaAnterior(prisma, cartaoId, linha)) != null,
      categoriaInicial: await sugerirCategoriaFatura(linha),
      incluida: !jaImportada && duplicataSimilar?.data.toISOString().slice(0, 10) !== linha.data,
    });
  }

  const avisos: string[] = [];
  const legado = await valorLegadoCartaoDeCredito(competencia);
  if (legado != null) {
    avisos.push(
      `A categoria "Cartão de crédito" já tem ${formatCentavosBRL(Math.abs(legado))} em ${nomeMes(competencia)} (valor migrado da planilha). ` +
        "Importar esta fatura contaria o gasto do cartão duas vezes. Zere o valor legado dessa competência ou não importe a fatura.",
    );
  }
  if (fatura.finalCartao != null && fatura.finalCartao !== cartao.final4) {
    avisos.push(`O final do cartão na fatura (${fatura.finalCartao}) é diferente do cartão selecionado (${cartao.final4}). Confira se é o cartão certo.`);
  }
  if (origemCsv) {
    avisos.push(
      `O CSV não traz fechamento, vencimento nem total da fatura. Usei os dias do cadastro do cartão (fecha dia ${cartao.diaFechamento}, ` +
        `vence dia ${cartao.diaVencimento}) e a compra mais recente do arquivo para achar o mês; confira o mês acima e compare a soma com o total no app do banco.`,
    );
  }
  const diaFechamentoFatura = Number(fatura.fechamento.slice(8, 10));
  const diaVencimentoFatura = Number(fatura.vencimento.slice(8, 10));
  if (diaFechamentoFatura !== cartao.diaFechamento || diaVencimentoFatura !== cartao.diaVencimento) {
    avisos.push(
      `Na fatura o fechamento é dia ${diaFechamentoFatura} e o vencimento dia ${diaVencimentoFatura}; o cartão está cadastrado com fechamento dia ` +
        `${cartao.diaFechamento} e vencimento dia ${cartao.diaVencimento}. A competência segue o vencimento da fatura (${nomeMes(competencia)}); ` +
        "acerte o cadastro para as compras digitadas à mão caírem no mesmo mês.",
    );
  }

  return { fatura, competencia, itens, avisos };
}

export interface ItemConfirmacaoFatura {
  linha: LinhaFatura;
  hash: string;
  jaImportada: boolean;
  incluida: boolean;
  categoriaId: string | null;
}

/** Espelha ImportacaoFaturaRepository.importar: grava tudo numa transação (tudo ou nada). */
export async function confirmarImportacaoFatura(
  cartaoId: string,
  fatura: FaturaLida,
  hashArquivo: string,
  arquivoNome: string,
  itens: ItemConfirmacaoFatura[],
): Promise<{ importados: number; importacaoId: string | null; competencia: string }> {
  const competencia = competenciaDe(fatura);
  const selecionados = itens.filter((item) => item.incluida && !item.jaImportada);
  if (selecionados.length === 0) return { importados: 0, importacaoId: null, competencia };

  const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: cartaoId } });
  const importacaoId = randomUUID();
  const datas = selecionados.map((i) => i.linha.data);

  await prisma.$transaction(async (tx) => {
    await tx.importacao.create({
      data: {
        id: importacaoId,
        arquivoNome,
        hashArquivo,
        tipo: "FATURA",
        cartaoId,
        periodoInicio: datas.reduce((a, b) => (b < a ? b : a)),
        periodoFim: datas.reduce((a, b) => (b > a ? b : a)),
        banco: fatura.layout,
        status: "CONCLUIDA",
        fechamento: fatura.fechamento,
        vencimento: fatura.vencimento,
      },
    });

    for (const item of selecionados) {
      const linha = item.linha;
      const dataLancamento = new Date(`${linha.data}T00:00:00.000Z`);

      if (linha.natureza !== "CREDITO") {
        const grupoParcelamentoId =
          linha.parcelaNumero != null && linha.parcelaTotal != null
            ? ((await parcelaAnterior(tx, cartaoId, linha))?.grupoParcelamentoId ?? randomUUID())
            : null;
        await tx.lancamento.create({
          data: {
            data: dataLancamento,
            competencia,
            descricao: linha.descricaoOriginal,
            descricaoOriginal: linha.descricaoOriginal,
            valorCentavos: -Math.abs(linha.valorCentavos),
            tipo: "DESPESA",
            categoriaId: item.categoriaId,
            cartaoId,
            membroId: cartao.titularId,
            parcelaNumero: linha.parcelaNumero,
            parcelaTotal: linha.parcelaTotal,
            grupoParcelamentoId,
            origem: "IMPORTACAO",
            importacaoId,
            hashDedup: item.hash,
          },
        });
        continue;
      }

      const original = await compraOriginal(tx, cartaoId, competencia, linha);
      await tx.lancamento.create({
        data: {
          data: dataLancamento,
          competencia,
          descricao: linha.descricaoOriginal,
          descricaoOriginal: linha.descricaoOriginal,
          valorCentavos: Math.abs(linha.valorCentavos),
          tipo: "DESPESA",
          categoriaId: original ? (original.categoriaId ?? item.categoriaId) : item.categoriaId,
          cartaoId,
          membroId: cartao.titularId,
          origem: "IMPORTACAO",
          importacaoId,
          hashDedup: item.hash,
          estornoDeId: original?.id ?? null,
        },
      });
    }
  });

  return { importados: selecionados.length, importacaoId, competencia };
}

export async function desfazerImportacaoFatura(importacaoId: string): Promise<void> {
  await prisma.$transaction([
    prisma.lancamento.deleteMany({ where: { importacaoId } }),
    prisma.importacao.update({ where: { id: importacaoId }, data: { status: "CANCELADA" } }),
  ]);
}
