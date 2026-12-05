import { randomUUID } from "node:crypto";
import { prisma } from "../prisma.js";
import { avancar, deConta } from "./competencia.js";
import { jaPagou, resumoFatura } from "./fatura-service.js";
import { sugerir as sugerirCategoria } from "./categorizacao-service.js";
import { incluidaPadrao } from "./importacao/conferencia-fatura.js";
import { encontrarDuplicataSimilar } from "./importacao/detector-duplicata-similar.js";
import {
  sugerirPagamentoFatura,
  sugerirTransferencia,
  parecePagamentoDeCartao,
  type CartaoRef,
  type ContaRef,
  type FaturaEmAberto,
  type LancamentoCandidato,
  type MembroRef,
} from "./importacao/detector-vinculo.js";
import { calcularHashExtrato } from "./importacao/hash-dedup.js";
import type { BancoLayout, LinhaExtrato } from "./importacao/types.js";

export interface ItemPreviewExtrato {
  linha: LinhaExtrato;
  hash: string;
  jaImportada: boolean;
  duplicataSimilar: { id: string; tipo: string } | null;
  cartaoSugerido: { id: string; nome: string } | null;
  competenciaSugerida: string | null;
  contaSugerida: { id: string; nome: string } | null;
  lancamentoParaSubstituir: { id: string } | null;
  sugereTransferenciaPix: boolean;
  sugereFaturaGenerica: boolean;
  categoriaInicial: string | null;
  incluida: boolean;
  vinculoAceito: boolean;
}

/** Espelha montarItens de ImportacaoExtratoScreen.kt: dedup, vínculo e sugestão de categoria por linha. */
export async function montarItensExtrato(contaId: string, linhas: LinhaExtrato[], hoje: string): Promise<ItemPreviewExtrato[]> {
  if (linhas.length === 0) return [];
  const datas = linhas.map((l) => l.data);
  const janelaInicio = datas.reduce((a, b) => (b < a ? b : a));
  const janelaFim = datas.reduce((a, b) => (b > a ? b : a));

  const outrasContasAtivas = await prisma.conta.findMany({ where: { ativa: true, id: { not: contaId } } });
  const cartoesAtivos = await prisma.cartao.findMany({ where: { ativo: true } });
  const membros = await prisma.membro.findMany();

  const inicioDate = new Date(`${janelaInicio}T00:00:00.000Z`);
  const fimDate = new Date(`${janelaFim}T23:59:59.999Z`);

  const existentesMesmaConta = await prisma.lancamento.findMany({
    where: { contaId, data: { gte: inicioDate, lte: fimDate } },
  });
  const existentesOutrasContas =
    outrasContasAtivas.length === 0
      ? []
      : await prisma.lancamento.findMany({
          where: { contaId: { in: outrasContasAtivas.map((c) => c.id) }, data: { gte: inicioDate, lte: fimDate } },
        });

  const competencias: string[] = [];
  {
    let mes = avancar(deConta(janelaInicio), -1);
    const fimMes = avancar(deConta(janelaFim), 1);
    while (mes <= fimMes) {
      competencias.push(mes);
      mes = avancar(mes, 1);
    }
  }

  const faturasEmAberto: FaturaEmAberto[] = [];
  for (const cartao of cartoesAtivos) {
    for (const competencia of competencias) {
      if (await jaPagou(cartao.id, competencia)) continue;
      const resumo = await resumoFatura(cartao.id, competencia, hoje);
      if (resumo.totalCentavos > 0) {
        faturasEmAberto.push({ cartao: toCartaoRef(cartao), competencia, totalCentavos: -resumo.totalCentavos });
      }
    }
  }

  const outrasContasRef: ContaRef[] = outrasContasAtivas.map((c) => ({ id: c.id }));
  const cartoesRef: CartaoRef[] = cartoesAtivos.map(toCartaoRef);
  const membrosRef: MembroRef[] = membros.map((m) => ({ nome: m.nome }));
  const candidatosOutrasContas: LancamentoCandidato[] = existentesOutrasContas.map((l) => ({
    id: l.id,
    data: l.data.toISOString().slice(0, 10),
    valorCentavos: l.valorCentavos,
    contaId: l.contaId,
  }));

  const itens: ItemPreviewExtrato[] = [];
  for (const linha of linhas) {
    const hash = calcularHashExtrato(contaId, linha);
    const jaImportada = (await prisma.lancamento.findFirst({ where: { hashDedup: hash } })) != null;
    const sugestaoCategoria = await sugerirCategoria(linha.descricaoOriginal);
    const sugestaoTransferencia = sugerirTransferencia(linha, outrasContasRef, candidatosOutrasContas, membrosRef);
    const sugestaoFatura = sugerirPagamentoFatura(linha, cartoesRef, faturasEmAberto);

    const duplicataSimilar = jaImportada ? null : encontrarDuplicataSimilar(linha.data, linha.valorCentavos, existentesMesmaConta);

    itens.push({
      linha,
      hash,
      jaImportada,
      duplicataSimilar: duplicataSimilar ? { id: duplicataSimilar.id, tipo: duplicataSimilar.tipo } : null,
      cartaoSugerido: sugestaoFatura?.cartao ? { id: sugestaoFatura.cartao.id, nome: sugestaoFatura.cartao.nome } : null,
      competenciaSugerida: sugestaoFatura?.competencia ?? null,
      contaSugerida: sugestaoTransferencia?.conta
        ? { id: sugestaoTransferencia.conta.id, nome: outrasContasAtivas.find((c) => c.id === sugestaoTransferencia.conta!.id)!.nome }
        : null,
      lancamentoParaSubstituir: sugestaoTransferencia?.lancamentoParaSubstituir ? { id: sugestaoTransferencia.lancamentoParaSubstituir.id } : null,
      sugereTransferenciaPix: sugestaoTransferencia != null && sugestaoTransferencia.conta == null,
      sugereFaturaGenerica: sugestaoFatura == null && parecePagamentoDeCartao(linha) && cartoesAtivos.length > 0,
      categoriaInicial: sugestaoCategoria?.categoriaId ?? null,
      incluida: incluidaPadrao(jaImportada, duplicataSimilar?.tipo ?? null),
      vinculoAceito: sugestaoFatura?.porValor === true,
    });
  }
  return itens;
}

function toCartaoRef(c: { id: string; nome: string; ativo: boolean }): CartaoRef {
  return { id: c.id, nome: c.nome, ativo: c.ativo };
}

export interface ItemConfirmacaoExtrato {
  linha: LinhaExtrato;
  hash: string;
  jaImportada: boolean;
  incluida: boolean;
  categoriaId: string | null;
  vinculoAceito: boolean;
  cartaoSugeridoId: string | null;
  competenciaSugerida: string | null;
  contaSugeridaId: string | null;
  lancamentoParaSubstituirId: string | null;
  contaEscolhidaParaTransferenciaId: string | null;
  cartaoEscolhidoParaFaturaId: string | null;
}

/** Espelha confirmarImportacao: 3 ramos (pagar fatura / transferência / lançamento normal). */
export async function confirmarImportacaoExtrato(
  contaId: string,
  banco: BancoLayout,
  hashArquivo: string,
  arquivoNome: string,
  itens: ItemConfirmacaoExtrato[],
  hoje: string,
): Promise<{ importados: number; importacaoId: string }> {
  const conta = await prisma.conta.findUniqueOrThrow({ where: { id: contaId } });
  const membroPadrao = conta.titularId;
  const selecionados = itens.filter((item) => item.incluida && !item.jaImportada);
  const importacaoId = randomUUID();
  let importados = 0;

  for (const item of selecionados) {
    const linha = item.linha;
    const cartaoId = item.cartaoSugeridoId ?? item.cartaoEscolhidoParaFaturaId;
    const contaVinculadaId = item.contaSugeridaId ?? item.contaEscolhidaParaTransferenciaId;

    if (item.vinculoAceito && cartaoId) {
      const competencia = (item.cartaoSugeridoId ? item.competenciaSugerida : null) ?? deConta(linha.data);
      if (!(await jaPagou(cartaoId, competencia))) {
        await prisma.lancamento.create({
          data: {
            data: new Date(`${linha.data}T00:00:00.000Z`),
            competencia,
            descricao: "Pagamento de fatura",
            valorCentavos: -Math.abs(linha.valorCentavos),
            tipo: "PAGAMENTO_FATURA",
            contaId,
            cartaoId,
            membroId: membroPadrao,
          },
        });
        importados++;
      }
    } else if (item.vinculoAceito && contaVinculadaId) {
      const contaVinculada = await prisma.conta.findUniqueOrThrow({ where: { id: contaVinculadaId } });
      const negativo = linha.valorCentavos < 0;
      const origemId = negativo ? contaId : contaVinculadaId;
      const destinoId = negativo ? contaVinculadaId : contaId;
      const abs = Math.abs(linha.valorCentavos);
      const transferenciaId = randomUUID();
      const dataLancamento = new Date(`${linha.data}T00:00:00.000Z`);
      const competencia = deConta(linha.data);

      await prisma.$transaction([
        ...(item.lancamentoParaSubstituirId ? [prisma.lancamento.delete({ where: { id: item.lancamentoParaSubstituirId } })] : []),
        prisma.lancamento.create({
          data: {
            data: dataLancamento,
            competencia,
            descricao: linha.descricaoOriginal,
            valorCentavos: -abs,
            tipo: "TRANSFERENCIA",
            contaId: origemId,
            membroId: origemId === contaId ? membroPadrao : contaVinculada.titularId,
            transferenciaId,
          },
        }),
        prisma.lancamento.create({
          data: {
            data: dataLancamento,
            competencia,
            descricao: linha.descricaoOriginal,
            valorCentavos: abs,
            tipo: "TRANSFERENCIA",
            contaId: destinoId,
            membroId: destinoId === contaId ? membroPadrao : contaVinculada.titularId,
            transferenciaId,
          },
        }),
      ]);
      importados++;
    } else {
      await prisma.lancamento.create({
        data: {
          data: new Date(`${linha.data}T00:00:00.000Z`),
          competencia: deConta(linha.data),
          descricao: linha.descricaoOriginal,
          descricaoOriginal: linha.descricaoOriginal,
          valorCentavos: linha.valorCentavos,
          tipo: linha.valorCentavos < 0 ? "DESPESA" : "RECEITA",
          categoriaId: item.categoriaId,
          contaId,
          membroId: membroPadrao,
          origem: "IMPORTACAO",
          importacaoId,
          hashDedup: item.hash,
        },
      });
      importados++;
    }
  }

  const datasTodas = itens.map((i) => i.linha.data);
  await prisma.importacao.create({
    data: {
      id: importacaoId,
      arquivoNome,
      hashArquivo,
      tipo: "EXTRATO",
      contaId,
      periodoInicio: datasTodas.length ? datasTodas.reduce((a, b) => (b < a ? b : a)) : hoje,
      periodoFim: datasTodas.length ? datasTodas.reduce((a, b) => (b > a ? b : a)) : hoje,
      banco,
      status: "CONCLUIDA",
    },
  });

  return { importados, importacaoId };
}
