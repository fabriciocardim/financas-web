/**
 * Dump/restauração de todas as tabelas de dados, no mesmo formato (nomes de tabela/coluna,
 * convenções de tipo) do `data/BackupSnapshot.kt` do app original — para que um backup `.fsync`
 * exportado por um app possa ser restaurado no outro (specs/015-backup-restore).
 *
 * Tabelas que não existem no web ("fatura_manual", "events" — marca de fatura manual sem PDF e
 * log de sincronização CRDT entre aparelhos, ambos sem equivalente aqui) são sempre exportadas
 * vazias e ignoradas na restauração. Campos que só existem aqui (Categoria.diaEsperado,
 * Lancamento.descricaoOriginal) são incluídos como colunas extras no JSON — o importador do app
 * original as ignora (lê só as colunas que a própria tabela dele tem), mas o round-trip
 * web→web preserva o valor. `Cartao.limiteCentavos` nulo (sem limite configurado, permitido no
 * web) é exportado como 0, pois `limite_cents` é NOT NULL no schema do app original.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "../prisma.js";

type Celula = string | number | null;
type Linha = Record<string, Celula>;
export type Dump = Record<string, Linha[]>;

/** Ordem de inserção (pais antes de filhos); a restauração apaga na ordem inversa. Mesma ordem
 * de `TABELAS_BACKUP` no app original. */
export const TABELAS_BACKUP = [
  "membro",
  "grupo",
  "conta",
  "categoria",
  "cartao",
  "ativo",
  "avaliacao_ativo",
  "saldo_mensal_confirmado",
  "conta_conferida",
  "cartao_sem_lancamento",
  "fatura_manual",
  "lancamento",
  "orcamento",
  "importacao",
  "mapeamento_csv",
  "regra_categorizacao",
  "events",
] as const;

function s(v: unknown): string {
  return String(v);
}
function sOrNull(v: unknown): string | null {
  return v === null || v === undefined ? null : String(v);
}
function n(v: unknown): number {
  return Number(v);
}
function nOrNull(v: unknown): number | null {
  return v === null || v === undefined ? null : Number(v);
}
function bool(v: unknown): boolean {
  return Number(v) === 1;
}
function boolInt(v: boolean): number {
  return v ? 1 : 0;
}
/** "AAAA-MM-DD" -> meia-noite UTC (mesma convenção do seed/rotas existentes). */
function dataIso(v: unknown): Date {
  return new Date(`${v}T00:00:00.000Z`);
}
function soData(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function lerTudo(): Promise<Dump> {
  const [membros, grupos, contas, categorias, cartoes, ativos, avaliacoes, saldos, conferidas, semLancamentos, lancamentos, orcamento, importacoes, mapeamentos, regras] =
    await Promise.all([
      prisma.membro.findMany(),
      prisma.grupo.findMany(),
      prisma.conta.findMany(),
      prisma.categoria.findMany(),
      prisma.cartao.findMany(),
      prisma.ativo.findMany(),
      prisma.avaliacaoAtivo.findMany(),
      prisma.saldoMensalConfirmado.findMany(),
      prisma.contaConferida.findMany(),
      prisma.cartaoSemLancamento.findMany(),
      prisma.lancamento.findMany(),
      prisma.orcamentoItem.findMany(),
      prisma.importacao.findMany(),
      prisma.mapeamentoCsv.findMany(),
      prisma.regraCategorizacao.findMany(),
    ]);

  return {
    membro: membros.map((m) => ({ id: m.id, nome: m.nome, prefixo: m.prefixo })),
    grupo: grupos.map((g) => ({ id: g.id, nome: g.nome, tipo: g.tipo, ordem: g.ordem })),
    conta: contas.map((c) => ({
      id: c.id,
      nome: c.nome,
      instituicao: c.instituicao ?? "",
      tipo: c.tipo,
      titular_id: c.titularId,
      liquidez_imediata: boolInt(c.liquidezUsoImediato),
      saldo_inicial_cents: c.saldoInicialCentavos,
      saldo_inicial_data: soData(c.saldoInicialData),
      ativa: boolInt(c.ativa),
      aparece_no_patrimonio: boolInt(c.apareceNoPatrimonio),
    })),
    categoria: categorias.map((cat) => ({
      id: cat.id,
      grupo_id: cat.grupoId,
      nome: cat.nome,
      natureza: cat.natureza,
      recorrencia: cat.recorrencia,
      ativa: boolInt(!cat.arquivada),
      dia_esperado: nOrNull(cat.diaEsperado),
    })),
    cartao: cartoes.map((c) => ({
      id: c.id,
      nome: c.nome,
      bandeira: c.bandeira ?? "",
      final: c.final4 ?? "",
      titular_id: c.titularId,
      dia_fechamento: c.diaFechamento,
      dia_vencimento: c.diaVencimento,
      conta_pagamento_id: c.contaPagamentoId ?? "",
      // app original exige limite_cents NOT NULL; cartão sem limite configurado vira 0 (R12).
      limite_cents: c.limiteCentavos ?? 0,
      ativo: boolInt(c.ativo),
    })),
    ativo: ativos.map((a) => ({
      id: a.id,
      tipo: a.tipo,
      nome: a.nome,
      titular_id: a.titularId,
      valor_aquisicao_cents: a.valorAquisicaoCentavos,
      data_aquisicao: soData(a.dataAquisicao),
      arquivado: boolInt(a.arquivado),
    })),
    avaliacao_ativo: avaliacoes.map((a) => ({
      id: a.id,
      ativo_id: a.ativoId,
      competencia: a.competencia,
      valor_cents: a.valorCentavos,
    })),
    saldo_mensal_confirmado: saldos.map((sm) => ({
      id: sm.id,
      conta_id: sm.contaId,
      competencia: sm.competencia,
      saldo_cents: sm.saldoCentavos,
    })),
    conta_conferida: conferidas.map((cc) => ({ id: cc.id, conta_id: cc.contaId, competencia: cc.competencia })),
    cartao_sem_lancamento: semLancamentos.map((cs) => ({
      id: cs.id,
      cartao_id: cs.cartaoId,
      competencia: cs.competencia,
    })),
    fatura_manual: [],
    lancamento: lancamentos.map((l) => ({
      id: l.id,
      data: soData(l.data),
      competencia: l.competencia,
      descricao: l.descricao,
      descricao_original: sOrNull(l.descricaoOriginal),
      valor_cents: l.valorCentavos,
      tipo: l.tipo,
      categoria_id: sOrNull(l.categoriaId),
      conta_id: sOrNull(l.contaId),
      cartao_id: sOrNull(l.cartaoId),
      membro_id: l.membroId,
      parcela_numero: nOrNull(l.parcelaNumero),
      parcela_total: nOrNull(l.parcelaTotal),
      grupo_parcelamento_id: sOrNull(l.grupoParcelamentoId),
      transferencia_id: sOrNull(l.transferenciaId),
      observacao: sOrNull(l.observacao),
      estorno_de: sOrNull(l.estornoDeId),
      origem: l.origem,
      importacao_id: sOrNull(l.importacaoId),
      hash_dedup: sOrNull(l.hashDedup),
    })),
    orcamento: orcamento.map((o) => ({
      id: o.id,
      categoria_id: o.categoriaId,
      ano: o.ano,
      mes: o.mes,
      valor_cents: o.valorCentavos,
      sobrescrito: boolInt(o.sobrescrito),
    })),
    importacao: importacoes.map((i) => ({
      id: i.id,
      arquivo_nome: i.arquivoNome,
      hash_arquivo: i.hashArquivo,
      tipo: i.tipo,
      conta_id: sOrNull(i.contaId),
      cartao_id: sOrNull(i.cartaoId),
      periodo_inicio: i.periodoInicio,
      periodo_fim: i.periodoFim,
      banco: i.banco,
      status: i.status,
      criado_em: i.createdAt.toISOString(),
      fechamento: sOrNull(i.fechamento),
      vencimento: sOrNull(i.vencimento),
    })),
    mapeamento_csv: mapeamentos.map((m) => ({
      id: m.id,
      assinatura_cabecalho: m.assinaturaCabecalho,
      indice_data: m.indiceData,
      indice_descricao: m.indiceDescricao,
      indice_valor: nOrNull(m.indiceValor),
      indice_debito: nOrNull(m.indiceDebito),
      indice_credito: nOrNull(m.indiceCredito),
      formato_data: m.formatoData,
    })),
    regra_categorizacao: regras.map((r) => ({
      id: r.id,
      padrao: r.padrao,
      categoria_id: r.categoriaId,
      prioridade: r.prioridade,
      origem: r.origem,
      acertos: r.acertos,
    })),
    events: [],
  };
}

export function contagemPorTabela(dump: Dump): Record<string, number> {
  return Object.fromEntries(TABELAS_BACKUP.map((t) => [t, dump[t]?.length ?? 0]));
}

const SENHA_LOGIN_PADRAO = "financas123";

/** Apaga tudo e recria a partir de [dump], numa única transação. Logins (User) não fazem parte
 * do formato portável (o app original não tem login) — são preservados por membroId quando o
 * membro continua existindo após a restauração, e recriados com senha padrão quando é um membro
 * novo (ex.: restaurando um backup do app original pela primeira vez). */
export async function substituirTudo(dump: Dump): Promise<Record<string, number>> {
  await prisma.$transaction(async (tx) => {
    const usuariosExistentes = await tx.user.findMany();
    const porMembroId = new Map(usuariosExistentes.map((u) => [u.membroId, u]));

    await tx.user.deleteMany();
    await tx.lancamento.deleteMany();
    await tx.orcamentoItem.deleteMany();
    await tx.importacao.deleteMany();
    await tx.mapeamentoCsv.deleteMany();
    await tx.regraCategorizacao.deleteMany();
    await tx.contaConferida.deleteMany();
    await tx.saldoMensalConfirmado.deleteMany();
    await tx.cartaoSemLancamento.deleteMany();
    await tx.avaliacaoAtivo.deleteMany();
    await tx.ativo.deleteMany();
    await tx.cartao.deleteMany();
    await tx.conta.deleteMany();
    await tx.categoria.deleteMany();
    await tx.membro.deleteMany();
    await tx.grupo.deleteMany();

    for (const r of dump.grupo ?? []) {
      await tx.grupo.create({ data: { id: s(r.id), nome: s(r.nome), tipo: s(r.tipo), ordem: n(r.ordem) } });
    }
    for (const r of dump.membro ?? []) {
      await tx.membro.create({ data: { id: s(r.id), nome: s(r.nome), prefixo: s(r.prefixo) } });
    }
    for (const r of dump.categoria ?? []) {
      await tx.categoria.create({
        data: {
          id: s(r.id),
          grupoId: s(r.grupo_id),
          nome: s(r.nome),
          natureza: s(r.natureza),
          recorrencia: s(r.recorrencia),
          arquivada: !bool(r.ativa),
          diaEsperado: nOrNull(r.dia_esperado),
        },
      });
    }
    for (const r of dump.conta ?? []) {
      await tx.conta.create({
        data: {
          id: s(r.id),
          nome: s(r.nome),
          instituicao: sOrNull(r.instituicao) || null,
          tipo: s(r.tipo),
          titularId: s(r.titular_id),
          liquidezUsoImediato: bool(r.liquidez_imediata),
          saldoInicialCentavos: n(r.saldo_inicial_cents),
          saldoInicialData: dataIso(r.saldo_inicial_data),
          ativa: bool(r.ativa),
          apareceNoPatrimonio: bool(r.aparece_no_patrimonio),
        },
      });
    }
    for (const r of dump.cartao ?? []) {
      await tx.cartao.create({
        data: {
          id: s(r.id),
          nome: s(r.nome),
          bandeira: sOrNull(r.bandeira) || null,
          final4: sOrNull(r.final) || null,
          titularId: s(r.titular_id),
          diaFechamento: n(r.dia_fechamento),
          diaVencimento: n(r.dia_vencimento),
          contaPagamentoId: sOrNull(r.conta_pagamento_id) || null,
          limiteCentavos: nOrNull(r.limite_cents),
          ativo: bool(r.ativo),
        },
      });
    }
    for (const r of dump.ativo ?? []) {
      await tx.ativo.create({
        data: {
          id: s(r.id),
          tipo: s(r.tipo),
          nome: s(r.nome),
          titularId: s(r.titular_id),
          valorAquisicaoCentavos: n(r.valor_aquisicao_cents),
          dataAquisicao: dataIso(r.data_aquisicao),
          arquivado: bool(r.arquivado),
        },
      });
    }
    for (const r of dump.avaliacao_ativo ?? []) {
      await tx.avaliacaoAtivo.create({
        data: { id: s(r.id), ativoId: s(r.ativo_id), competencia: s(r.competencia), valorCentavos: n(r.valor_cents) },
      });
    }
    for (const r of dump.saldo_mensal_confirmado ?? []) {
      await tx.saldoMensalConfirmado.create({
        data: { id: s(r.id), contaId: s(r.conta_id), competencia: s(r.competencia), saldoCentavos: n(r.saldo_cents) },
      });
    }
    for (const r of dump.conta_conferida ?? []) {
      await tx.contaConferida.create({ data: { id: s(r.id), contaId: s(r.conta_id), competencia: s(r.competencia) } });
    }
    for (const r of dump.cartao_sem_lancamento ?? []) {
      await tx.cartaoSemLancamento.create({
        data: { id: s(r.id), cartaoId: s(r.cartao_id), competencia: s(r.competencia) },
      });
    }
    for (const r of dump.regra_categorizacao ?? []) {
      await tx.regraCategorizacao.create({
        data: {
          id: s(r.id),
          padrao: s(r.padrao),
          categoriaId: s(r.categoria_id),
          prioridade: n(r.prioridade),
          origem: s(r.origem),
          acertos: n(r.acertos),
        },
      });
    }
    for (const r of dump.orcamento ?? []) {
      await tx.orcamentoItem.create({
        data: {
          id: s(r.id),
          categoriaId: s(r.categoria_id),
          ano: n(r.ano),
          mes: n(r.mes),
          valorCentavos: n(r.valor_cents),
          sobrescrito: bool(r.sobrescrito),
        },
      });
    }
    for (const r of dump.importacao ?? []) {
      await tx.importacao.create({
        data: {
          id: s(r.id),
          arquivoNome: s(r.arquivo_nome),
          hashArquivo: s(r.hash_arquivo),
          tipo: s(r.tipo),
          contaId: sOrNull(r.conta_id),
          cartaoId: sOrNull(r.cartao_id),
          periodoInicio: s(r.periodo_inicio),
          periodoFim: s(r.periodo_fim),
          banco: s(r.banco),
          status: s(r.status),
          createdAt: new Date(s(r.criado_em)),
          fechamento: sOrNull(r.fechamento),
          vencimento: sOrNull(r.vencimento),
        },
      });
    }
    for (const r of dump.mapeamento_csv ?? []) {
      await tx.mapeamentoCsv.create({
        data: {
          id: s(r.id),
          assinaturaCabecalho: s(r.assinatura_cabecalho),
          indiceData: n(r.indice_data),
          indiceDescricao: n(r.indice_descricao),
          indiceValor: nOrNull(r.indice_valor),
          indiceDebito: nOrNull(r.indice_debito),
          indiceCredito: nOrNull(r.indice_credito),
          formatoData: s(r.formato_data),
        },
      });
    }
    for (const r of dump.lancamento ?? []) {
      await tx.lancamento.create({
        data: {
          id: s(r.id),
          data: dataIso(r.data),
          competencia: s(r.competencia),
          descricaoOriginal: sOrNull(r.descricao_original),
          descricao: s(r.descricao),
          valorCentavos: n(r.valor_cents),
          tipo: s(r.tipo),
          categoriaId: sOrNull(r.categoria_id),
          contaId: sOrNull(r.conta_id),
          cartaoId: sOrNull(r.cartao_id),
          membroId: s(r.membro_id),
          origem: s(r.origem ?? "MANUAL"),
          importacaoId: sOrNull(r.importacao_id),
          hashDedup: sOrNull(r.hash_dedup),
          parcelaNumero: nOrNull(r.parcela_numero),
          parcelaTotal: nOrNull(r.parcela_total),
          grupoParcelamentoId: sOrNull(r.grupo_parcelamento_id),
          estornoDeId: sOrNull(r.estorno_de),
          observacao: sOrNull(r.observacao),
          transferenciaId: sOrNull(r.transferencia_id),
        },
      });
    }

    for (const r of dump.membro ?? []) {
      const membroId = s(r.id);
      const preservado = porMembroId.get(membroId);
      if (preservado) {
        await tx.user.create({ data: { id: preservado.id, email: preservado.email, passwordHash: preservado.passwordHash, membroId } });
      } else {
        const prefixo = s(r.prefixo).toLowerCase();
        const bcrypt = await import("bcryptjs");
        const passwordHash = await bcrypt.default.hash(SENHA_LOGIN_PADRAO, 10);
        await tx.user.create({ data: { id: randomUUID(), email: `${prefixo}@financas.local`, passwordHash, membroId } });
      }
    }
  });

  return contagemPorTabela(dump);
}
