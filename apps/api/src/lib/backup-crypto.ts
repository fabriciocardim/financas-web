/**
 * Cifra/decifra o corpo de um backup `.fsync`, byte a byte compatível com
 * `core/backup/BackupCrypto.kt` do app original: Argon2id deriva a chave AES-256 a partir da
 * senha e do salt; o corpo é cifrado com AES-256-GCM (tag de 16 bytes ao final do buffer, como
 * `javax.crypto.Cipher.doFinal` produz). Mesmos parâmetros Argon2id: t=3, m=65536 KiB, p=1,
 * dkLen=32 — formato espelhado para permitir importar o backup de um app no outro.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { argon2id } from "@noble/hashes/argon2.js";

const TAMANHO_SALT = 16;
const TAMANHO_NONCE = 12;
const TAMANHO_CHAVE_BYTES = 32;
const TAMANHO_TAG_BYTES = 16;
const ARGON2_ITERACOES = 3;
const ARGON2_MEMORIA_KB = 65_536;
const ARGON2_PARALELISMO = 1;

export interface ParametrosKdf {
  salt: Buffer;
  nonce: Buffer;
}

/** Arquivo adulterado (tag GCM não valida) ou senha incorreta — mesmo erro nos dois casos. */
export class BackupCryptoError extends Error {
  constructor() {
    super("Arquivo inválido, corrompido ou senha incorreta");
  }
}

export function gerarParametros(): ParametrosKdf {
  return { salt: randomBytes(TAMANHO_SALT), nonce: randomBytes(TAMANHO_NONCE) };
}

function derivarChave(senha: string, salt: Buffer): Buffer {
  const chave = argon2id(senha, salt, {
    t: ARGON2_ITERACOES,
    m: ARGON2_MEMORIA_KB,
    p: ARGON2_PARALELISMO,
    dkLen: TAMANHO_CHAVE_BYTES,
  });
  return Buffer.from(chave);
}

export function cifrar(corpoDescomprimido: Buffer, senha: string, parametros: ParametrosKdf): Buffer {
  const chave = derivarChave(senha, parametros.salt);
  const cipher = createCipheriv("aes-256-gcm", chave, parametros.nonce, { authTagLength: TAMANHO_TAG_BYTES });
  const dados = Buffer.concat([cipher.update(corpoDescomprimido), cipher.final()]);
  return Buffer.concat([dados, cipher.getAuthTag()]);
}

export function decifrar(corpoCifrado: Buffer, senha: string, parametros: ParametrosKdf): Buffer {
  const chave = derivarChave(senha, parametros.salt);
  const tag = corpoCifrado.subarray(corpoCifrado.length - TAMANHO_TAG_BYTES);
  const dados = corpoCifrado.subarray(0, corpoCifrado.length - TAMANHO_TAG_BYTES);
  try {
    const decipher = createDecipheriv("aes-256-gcm", chave, parametros.nonce, { authTagLength: TAMANHO_TAG_BYTES });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(dados), decipher.final()]);
  } catch {
    throw new BackupCryptoError();
  }
}
