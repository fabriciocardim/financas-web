/**
 * Importa um backup .fsync (gerado pela tela "Backup" do app original financas-app) para o
 * banco do financas-web. Uso:
 *
 *   FSYNC_PASSWORD=senha-do-backup npx tsx scripts/import-fsync.ts caminho/para/arquivo.fsync
 *
 * Formato do .fsync (core/backup/BackupCrypto.kt + data/BackupRepository.kt do app original):
 *   <cabeçalho JSON em claro>\n<corpo cifrado>
 *   cabeçalho: { formatoVersao, deviceIdOrigem, salt (base64), nonce (base64), contagemEventos }
 *   corpo cifrado: AES-256-GCM( gzip( JSON de { tabela: [ { coluna: valor } ] } ) )
 *   chave AES: Argon2id(senha, salt, t=3, m=65536 KiB, p=1, dkLen=32)
 *   tag GCM: últimos 16 bytes do corpo cifrado (padrão javax.crypto.Cipher.doFinal)
 */
import { gunzipSync } from "node:zlib";
import { createDecipheriv } from "node:crypto";
import { readFileSync } from "node:fs";
import { argon2id } from "@noble/hashes/argon2.js";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type Row = Record<string, string | number | null>;
type Dump = Record<string, Row[]>;

function decifrarFsync(bytes: Buffer, senha: string): Dump {
  const quebra = bytes.indexOf(0x0a); // '\n'
  const cabecalho = JSON.parse(bytes.subarray(0, quebra).toString("utf8"));
  if (cabecalho.formatoVersao > 1) {
    throw new Error(`Versão de backup não suportada: ${cabecalho.formatoVersao}`);
  }
  const salt = Buffer.from(cabecalho.salt, "base64");
  const nonce = Buffer.from(cabecalho.nonce, "base64");
  const corpoCifrado = bytes.subarray(quebra + 1);

  const chave = argon2id(senha, salt, { t: 3, m: 65536, p: 1, dkLen: 32 });

  const tag = corpoCifrado.subarray(corpoCifrado.length - 16);
  const dados = corpoCifrado.subarray(0, corpoCifrado.length - 16);

  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(chave), nonce);
  decipher.setAuthTag(tag);
  let corpoGzip: Buffer;
  try {
    corpoGzip = Buffer.concat([decipher.update(dados), decipher.final()]);
  } catch {
    throw new Error("Arquivo inválido, corrompido ou senha incorreta.");
  }
  const json = gunzipSync(corpoGzip).toString("utf8");
  return JSON.parse(json) as Dump;
}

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
function dataIso(v: unknown): Date {
  // "AAAA-MM-DD" -> meia-noite UTC, mesma convenção do seed/rotas existentes
  return new Date(`${v}T00:00:00.000Z`);
}

async function main() {
  const caminho = process.argv[2];
  const senha = process.env.FSYNC_PASSWORD;
  if (!caminho || !senha) {
    console.error("Uso: FSYNC_PASSWORD=senha npx tsx scripts/import-fsync.ts caminho/para/arquivo.fsync");
    process.exit(1);
  }

  console.log("Lendo e decifrando o backup...");
  const bytes = readFileSync(caminho);
  const dump = decifrarFsync(bytes, senha);
  console.log(
    "Backup decifrado. Contagens:",
    Object.fromEntries(Object.entries(dump).map(([k, v]) => [k, v.length])),
  );

  console.log("Limpando dados atuais (lançamentos, orçamento, patrimônio, cadastros, usuários)...");
  await prisma.lancamento.deleteMany();
  await prisma.orcamentoItem.deleteMany();
  await prisma.contaConferida.deleteMany();
  await prisma.saldoMensalConfirmado.deleteMany();
  await prisma.avaliacaoAtivo.deleteMany();
  await prisma.cartao.deleteMany();
  await prisma.ativo.deleteMany();
  await prisma.conta.deleteMany();
  await prisma.categoria.deleteMany();
  await prisma.grupo.deleteMany();
  await prisma.user.deleteMany();
  await prisma.membro.deleteMany();

  console.log("Importando grupos...");
  for (const r of dump.grupo ?? []) {
    await prisma.grupo.create({
      data: { id: s(r.id), nome: s(r.nome), tipo: s(r.tipo), ordem: n(r.ordem) },
    });
  }

  console.log("Importando categorias...");
  for (const r of dump.categoria ?? []) {
    await prisma.categoria.create({
      data: {
        id: s(r.id),
        grupoId: s(r.grupo_id),
        nome: s(r.nome),
        natureza: s(r.natureza),
        recorrencia: s(r.recorrencia),
        arquivada: !bool(r.ativa),
      },
    });
  }

  console.log("Importando membros + usuários de login...");
  const senhaLoginPadrao = process.env.IMPORT_LOGIN_PASSWORD ?? "financas123";
  const hashPadrao = await bcrypt.hash(senhaLoginPadrao, 10);
  const loginsCreated: string[] = [];
  for (const r of dump.membro ?? []) {
    const membroId = s(r.id);
    await prisma.membro.create({ data: { id: membroId, nome: s(r.nome), prefixo: s(r.prefixo) } });
    const email = `${s(r.prefixo).toLowerCase()}@financas.local`;
    await prisma.user.create({ data: { email, passwordHash: hashPadrao, membroId } });
    loginsCreated.push(email);
  }

  console.log("Importando contas...");
  for (const r of dump.conta ?? []) {
    await prisma.conta.create({
      data: {
        id: s(r.id),
        nome: s(r.nome),
        instituicao: s(r.instituicao),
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

  console.log("Importando cartões...");
  for (const r of dump.cartao ?? []) {
    await prisma.cartao.create({
      data: {
        id: s(r.id),
        nome: s(r.nome),
        bandeira: s(r.bandeira),
        final4: s(r.final),
        titularId: s(r.titular_id),
        diaFechamento: n(r.dia_fechamento),
        diaVencimento: n(r.dia_vencimento),
        contaPagamentoId: s(r.conta_pagamento_id),
        limiteCentavos: n(r.limite_cents),
        ativo: bool(r.ativo),
      },
    });
  }

  console.log("Importando bens (ativos)...");
  for (const r of dump.ativo ?? []) {
    await prisma.ativo.create({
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

  console.log("Importando avaliações de ativos...");
  for (const r of dump.avaliacao_ativo ?? []) {
    await prisma.avaliacaoAtivo.create({
      data: {
        id: s(r.id),
        ativoId: s(r.ativo_id),
        competencia: s(r.competencia),
        valorCentavos: n(r.valor_cents),
      },
    });
  }

  console.log("Importando saldos mensais confirmados (conciliação)...");
  for (const r of dump.saldo_mensal_confirmado ?? []) {
    await prisma.saldoMensalConfirmado.create({
      data: {
        id: s(r.id),
        contaId: s(r.conta_id),
        competencia: s(r.competencia),
        saldoCentavos: n(r.saldo_cents),
      },
    });
  }

  console.log("Importando contas conferidas...");
  for (const r of dump.conta_conferida ?? []) {
    await prisma.contaConferida.create({
      data: {
        id: s(r.id),
        contaId: s(r.conta_id),
        competencia: s(r.competencia),
      },
    });
  }

  console.log("Importando lançamentos...");
  for (const r of dump.lancamento ?? []) {
    await prisma.lancamento.create({
      data: {
        id: s(r.id),
        data: dataIso(r.data),
        competencia: s(r.competencia),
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

  console.log("Importando orçamento...");
  for (const r of dump.orcamento ?? []) {
    await prisma.orcamentoItem.create({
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

  console.log("\nImportação concluída.");
  console.log(`Logins criados (senha: "${senhaLoginPadrao}", troque depois de entrar):`);
  loginsCreated.forEach((e) => console.log(` - ${e}`));
}

main()
  .catch((e) => {
    console.error("Falha na importação:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
