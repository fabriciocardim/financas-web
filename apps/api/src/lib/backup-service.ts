/**
 * Orquestra exportar/restaurar backup `.fsync` — mesmo formato de cabeçalho do app original
 * (data/BackupRepository.kt): `<cabeçalho JSON em claro>\n<corpo cifrado>`, cabeçalho com
 * formatoVersao/deviceIdOrigem/salt/nonce/contagemEventos, corpo AES-256-GCM(gzip(JSON do dump)).
 */
import { gzipSync, gunzipSync } from "node:zlib";
import { prisma } from "../prisma.js";
import { gerarParametros, cifrar, decifrar, BackupCryptoError } from "./backup-crypto.js";
import { lerTudo, substituirTudo, contagemPorTabela, type Dump } from "./backup-snapshot.js";

const FORMATO_VERSAO_ATUAL = 1;
/** O web não tem múltiplos aparelhos/sync local-first — um id fixo identifica a origem no
 * cabeçalho do arquivo, só informativo (o app original usa isso pra depurar sync entre telefones). */
const DEVICE_ID_ORIGEM = "financas-web";

export interface BackupExportado {
  nomeArquivo: string;
  bytes: Buffer;
}

export interface ResumoBackup {
  contagemPorTabela: Record<string, number>;
  formatoVersao: number;
  deviceIdOrigem: string;
}

export type ResultadoValidacao =
  | { tipo: "valido"; resumo: ResumoBackup; dump: Dump }
  | { tipo: "senha_ou_arquivo_invalido" }
  | { tipo: "versao_nao_suportada" };

export async function ultimoBackupEm(): Promise<string | null> {
  const row = await prisma.appMeta.findUnique({ where: { key: "last_backup_at" } });
  return row?.value ?? null;
}

async function registrarUltimoBackup(agora: string): Promise<void> {
  await prisma.appMeta.upsert({
    where: { key: "last_backup_at" },
    create: { key: "last_backup_at", value: agora },
    update: { value: agora },
  });
}

export async function exportarBackup(senha: string): Promise<BackupExportado> {
  if (!senha.trim()) throw new Error("Senha obrigatória para exportar um backup");

  const dump = await lerTudo();
  const corpoGzip = gzipSync(Buffer.from(JSON.stringify(dump), "utf-8"));
  const parametros = gerarParametros();
  const corpoCifrado = cifrar(corpoGzip, senha, parametros);

  const agora = new Date().toISOString();
  const cabecalho = {
    formatoVersao: FORMATO_VERSAO_ATUAL,
    deviceIdOrigem: DEVICE_ID_ORIGEM,
    salt: parametros.salt.toString("base64"),
    nonce: parametros.nonce.toString("base64"),
    contagemEventos: 0,
  };
  const bytes = Buffer.concat([Buffer.from(JSON.stringify(cabecalho), "utf-8"), Buffer.from("\n"), corpoCifrado]);

  await registrarUltimoBackup(agora);

  return { nomeArquivo: `financas-backup-${agora.slice(0, 10)}.fsync`, bytes };
}

/** Só valida e decifra — nenhuma escrita no banco acontece aqui. */
export function validarParaRestaurar(bytes: Buffer, senha: string): ResultadoValidacao {
  const indiceQuebra = bytes.indexOf(0x0a);
  if (indiceQuebra < 0) return { tipo: "senha_ou_arquivo_invalido" };

  let cabecalho: { formatoVersao: number; deviceIdOrigem: string; salt: string; nonce: string };
  try {
    cabecalho = JSON.parse(bytes.subarray(0, indiceQuebra).toString("utf-8"));
  } catch {
    return { tipo: "senha_ou_arquivo_invalido" };
  }
  if (cabecalho.formatoVersao > FORMATO_VERSAO_ATUAL) return { tipo: "versao_nao_suportada" };

  const parametros = { salt: Buffer.from(cabecalho.salt, "base64"), nonce: Buffer.from(cabecalho.nonce, "base64") };
  const corpoCifrado = bytes.subarray(indiceQuebra + 1);

  let corpoGzip: Buffer;
  try {
    corpoGzip = decifrar(corpoCifrado, senha, parametros);
  } catch (e) {
    if (e instanceof BackupCryptoError) return { tipo: "senha_ou_arquivo_invalido" };
    throw e;
  }

  let dump: Dump;
  try {
    dump = JSON.parse(gunzipSync(corpoGzip).toString("utf-8"));
  } catch {
    return { tipo: "senha_ou_arquivo_invalido" };
  }

  return {
    tipo: "valido",
    resumo: { contagemPorTabela: contagemPorTabela(dump), formatoVersao: cabecalho.formatoVersao, deviceIdOrigem: cabecalho.deviceIdOrigem },
    dump,
  };
}

/** Aplica um dump já validado e confirmado pelo usuário — substitui tudo numa única transação. */
export async function confirmarRestauracao(dump: Dump): Promise<Record<string, number>> {
  return substituirTudo(dump);
}
