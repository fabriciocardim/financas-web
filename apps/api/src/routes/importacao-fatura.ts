import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { datasDaFatura, deCartao, mesAtualIso } from "../lib/competencia.js";
import {
  confirmarImportacaoFatura,
  desfazerImportacaoFatura,
  importacaoAtivaDoArquivo,
  montarPreviewFatura,
  type ItemConfirmacaoFatura,
} from "../lib/importacao-fatura-service.js";
import { detectarBancoLayout } from "../lib/importacao/banco-layout-detector.js";
import { detectarFaturaLayout } from "../lib/importacao/fatura-layout-detector.js";
import { normalizarTextoFatura } from "../lib/importacao/fatura-texto.js";
import { calcularHashArquivo } from "../lib/importacao/hash-dedup.js";
import { parseFaturaXP, reconheceFaturaXP, ultimaDataFaturaXP } from "../lib/importacao/parsers/fatura-xp.js";
import { PARSERS_FATURA } from "../lib/importacao/parsers/fatura-index.js";
import type { FaturaLida, FaturaParseResult } from "../lib/importacao/types.js";
import { extrairTextoPdf } from "../lib/pdf-text-extractor.js";

export const importacaoFaturaRouter = Router();
importacaoFaturaRouter.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const MSG_PDF_SEM_TEXTO =
  "Este PDF é uma imagem, sem texto que o app consiga ler (é o caso do PDF da fatura da XP). " +
  "Importe o CSV da fatura (a XP permite baixar), peça o PDF com texto ou digite as compras.";
const MSG_EXTRATO = 'Este PDF parece ser um extrato de conta, não uma fatura de cartão. Use "Importar extrato" na tela de Contas.';
const MSG_NAO_RECONHECIDO = "Não reconheci o layout desta fatura. Hoje o app lê faturas em PDF do Banco do Brasil, Itaú e Nubank e o CSV da XP.";
const MSG_CSV_NAO_RECONHECIDO =
  "Não reconheci este CSV. Para faturas, o app lê o CSV da XP (colunas Data, Estabelecimento, Portador, Valor e Parcela).";

type RespostaProcessamento =
  | { tipo: "senha_necessaria" }
  | { tipo: "senha_incorreta" }
  | { tipo: "ja_importada" }
  | { tipo: "preview"; fatura: FaturaLida; competencia: string; itens: unknown[]; avisos: string[]; hashArquivo: string; arquivoNome: string; textoCsv: string | null }
  | { tipo: "erro"; motivo: string };

async function aplicarResultadoFatura(
  resultado: FaturaParseResult,
  cartaoId: string,
  hashArquivo: string,
  arquivoNome: string,
  origemCsv: boolean,
  textoCsv: string | null,
): Promise<RespostaProcessamento> {
  if (resultado.tipo === "falha") return { tipo: "erro", motivo: resultado.motivo };
  const preview = await montarPreviewFatura(cartaoId, resultado.fatura, origemCsv);
  return { tipo: "preview", fatura: preview.fatura, competencia: preview.competencia, itens: preview.itens, avisos: preview.avisos, hashArquivo, arquivoNome, textoCsv };
}

async function processarCsv(texto: string, cartaoId: string, arquivoNome: string, competenciaEscolhida: string | null): Promise<RespostaProcessamento> {
  if (!reconheceFaturaXP(texto)) return { tipo: "erro", motivo: MSG_CSV_NAO_RECONHECIDO };

  const hashArquivo = calcularHashArquivo(normalizarTextoFatura(texto));
  if (!competenciaEscolhida && (await importacaoAtivaDoArquivo(hashArquivo))) {
    return { tipo: "ja_importada" };
  }

  const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: cartaoId } });
  const ultimaData = ultimaDataFaturaXP(texto);
  const competencia = competenciaEscolhida ?? (ultimaData ? deCartao(ultimaData, cartao.diaFechamento, cartao.diaVencimento) : mesAtualIso());
  const { fechamento, vencimento } = datasDaFatura(competencia, cartao.diaFechamento, cartao.diaVencimento);

  return aplicarResultadoFatura(parseFaturaXP(texto, fechamento, vencimento), cartaoId, hashArquivo, arquivoNome, true, texto);
}

async function processarTextoPdf(textoBruto: string, cartaoId: string, arquivoNome: string): Promise<RespostaProcessamento> {
  const texto = normalizarTextoFatura(textoBruto);
  if (texto.trim().length === 0) return { tipo: "erro", motivo: MSG_PDF_SEM_TEXTO };

  const layout = detectarFaturaLayout(texto);
  if (!layout) {
    return { tipo: "erro", motivo: detectarBancoLayout(texto) != null ? MSG_EXTRATO : MSG_NAO_RECONHECIDO };
  }

  const hashArquivo = calcularHashArquivo(texto);
  if (await importacaoAtivaDoArquivo(hashArquivo)) return { tipo: "ja_importada" };

  const parser = PARSERS_FATURA[layout];
  if (!parser) return { tipo: "erro", motivo: MSG_NAO_RECONHECIDO };

  return aplicarResultadoFatura(parser(texto), cartaoId, hashArquivo, arquivoNome, false, null);
}

const processarSchema = z.object({ cartaoId: z.string().min(1), senha: z.string().optional() });

importacaoFaturaRouter.post("/processar", upload.single("arquivo"), async (req, res) => {
  const parsed = processarSchema.safeParse(req.body);
  if (!parsed.success || !req.file) {
    res.status(400).json({ error: "Arquivo e cartaoId são obrigatórios" });
    return;
  }
  const { cartaoId, senha } = parsed.data;
  const arquivo = req.file;

  if (arquivo.originalname.toLowerCase().endsWith(".csv")) {
    res.json(await processarCsv(arquivo.buffer.toString("utf-8"), cartaoId, arquivo.originalname, null));
    return;
  }

  const extraido = await extrairTextoPdf(arquivo.buffer, senha);
  if (extraido.tipo === "senha_necessaria") return void res.json({ tipo: "senha_necessaria" } satisfies RespostaProcessamento);
  if (extraido.tipo === "senha_incorreta") return void res.json({ tipo: "senha_incorreta" } satisfies RespostaProcessamento);
  if (extraido.tipo === "falha") return void res.json({ tipo: "erro", motivo: extraido.motivo } satisfies RespostaProcessamento);
  res.json(await processarTextoPdf(extraido.texto, cartaoId, arquivo.originalname));
});

const mudarCompetenciaSchema = z.object({
  cartaoId: z.string().min(1),
  textoCsv: z.string().min(1),
  arquivoNome: z.string().default("fatura.csv"),
  competencia: z.string().regex(/^\d{4}-\d{2}$/),
});

importacaoFaturaRouter.post("/mudar-competencia-csv", async (req, res) => {
  const parsed = mudarCompetenciaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { cartaoId, textoCsv, arquivoNome, competencia } = parsed.data;
  res.json(await processarCsv(textoCsv, cartaoId, arquivoNome, competencia));
});

const linhaFaturaSchema = z.object({
  data: z.string(),
  descricaoOriginal: z.string(),
  valorCentavos: z.number().int(),
  natureza: z.enum(["COMPRA", "ENCARGO", "CREDITO"]),
  parcelaNumero: z.number().int().nullable(),
  parcelaTotal: z.number().int().nullable(),
  categoriaImpressa: z.string().nullable(),
  ordemNoDia: z.number().int(),
});

const faturaLidaSchema = z.object({
  layout: z.string(),
  fechamento: z.string(),
  vencimento: z.string(),
  totalImpressoCentavos: z.number().int().nullable(),
  finalCartao: z.string().nullable(),
  linhas: z.array(linhaFaturaSchema),
  ignoradas: z.array(z.unknown()).default([]),
});

const itemConfirmacaoFaturaSchema = z.object({
  linha: linhaFaturaSchema,
  hash: z.string(),
  jaImportada: z.boolean(),
  incluida: z.boolean(),
  categoriaId: z.string().nullable(),
});

const confirmarSchema = z.object({
  cartaoId: z.string().min(1),
  hashArquivo: z.string(),
  arquivoNome: z.string().default("fatura"),
  fatura: faturaLidaSchema,
  itens: z.array(itemConfirmacaoFaturaSchema),
});

importacaoFaturaRouter.post("/confirmar", async (req, res) => {
  const parsed = confirmarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { cartaoId, hashArquivo, arquivoNome, fatura, itens } = parsed.data;

  if (await importacaoAtivaDoArquivo(hashArquivo)) {
    res.status(409).json({ error: "Esta fatura já foi importada. Para importar de novo, desfaça a importação anterior." });
    return;
  }

  const resultado = await confirmarImportacaoFatura(
    cartaoId,
    fatura as unknown as FaturaLida,
    hashArquivo,
    arquivoNome,
    itens as ItemConfirmacaoFatura[],
  );
  res.json(resultado);
});

importacaoFaturaRouter.post("/:importacaoId/desfazer", async (req, res) => {
  await desfazerImportacaoFatura(req.params.importacaoId);
  res.json({ ok: true });
});
