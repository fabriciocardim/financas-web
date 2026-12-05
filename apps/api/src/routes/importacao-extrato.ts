import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { confirmarImportacaoExtrato, montarItensExtrato, type ItemConfirmacaoExtrato } from "../lib/importacao-extrato-service.js";
import { detectarBancoLayout } from "../lib/importacao/banco-layout-detector.js";
import { calcularHashArquivo } from "../lib/importacao/hash-dedup.js";
import { lerCabecalhoCsv, assinaturaDoCabecalhoCsv, parseExtratoCsv } from "../lib/importacao/parsers/extrato-csv.js";
import { PARSERS_EXTRATO } from "../lib/importacao/parsers/extrato-index.js";
import type { BancoLayout, ExtratoParseResult, FormatoDataCsv, LinhaExtrato, MapeamentoColunasCsv } from "../lib/importacao/types.js";
import { extrairTextoPdf } from "../lib/pdf-text-extractor.js";

export const importacaoExtratoRouter = Router();
importacaoExtratoRouter.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

function hoje(): string {
  return new Date().toISOString().slice(0, 10);
}

type RespostaProcessamento =
  | { tipo: "senha_necessaria" }
  | { tipo: "senha_incorreta" }
  | { tipo: "mapeando_colunas"; cabecalho: string[]; textoArquivo: string }
  | { tipo: "escolhendo_mes"; linhas: LinhaExtrato[]; banco: BancoLayout; hashArquivo: string; meses: string[] }
  | { tipo: "preview"; itens: Awaited<ReturnType<typeof montarItensExtrato>>; banco: BancoLayout; hashArquivo: string }
  | { tipo: "erro"; motivo: string };

async function aplicarResultado(resultado: ExtratoParseResult, banco: BancoLayout, hashArquivo: string, contaId: string): Promise<RespostaProcessamento> {
  if (resultado.tipo === "falha") return { tipo: "erro", motivo: resultado.motivo };
  const meses = [...new Set(resultado.linhas.map((l) => l.data.slice(0, 7)))].sort();
  if (meses.length > 1) {
    return { tipo: "escolhendo_mes", linhas: resultado.linhas, banco, hashArquivo, meses };
  }
  const itens = await montarItensExtrato(contaId, resultado.linhas, hoje());
  return { tipo: "preview", itens, banco, hashArquivo };
}

async function processarTexto(texto: string, nomeArquivo: string, contaId: string): Promise<RespostaProcessamento> {
  const hashArquivo = calcularHashArquivo(texto);
  if (nomeArquivo.toLowerCase().endsWith(".csv")) {
    const cabecalho = lerCabecalhoCsv(texto);
    const assinatura = assinaturaDoCabecalhoCsv(cabecalho);
    const mapeamentoSalvo = await prisma.mapeamentoCsv.findUnique({ where: { assinaturaCabecalho: assinatura } });
    if (!mapeamentoSalvo) return { tipo: "mapeando_colunas", cabecalho, textoArquivo: texto };
    const mapeamento: MapeamentoColunasCsv = {
      assinaturaCabecalho: mapeamentoSalvo.assinaturaCabecalho,
      indiceData: mapeamentoSalvo.indiceData,
      indiceDescricao: mapeamentoSalvo.indiceDescricao,
      indiceValor: mapeamentoSalvo.indiceValor,
      indiceDebito: mapeamentoSalvo.indiceDebito,
      indiceCredito: mapeamentoSalvo.indiceCredito,
      formatoData: mapeamentoSalvo.formatoData as FormatoDataCsv,
    };
    return aplicarResultado(parseExtratoCsv(texto, mapeamento), "CSV_GENERICO", hashArquivo, contaId);
  }
  const banco = detectarBancoLayout(texto);
  if (!banco) return { tipo: "erro", motivo: "Layout de PDF não reconhecido. Tente exportar o extrato em CSV." };
  const parser = PARSERS_EXTRATO[banco];
  if (!parser) return { tipo: "erro", motivo: "Layout inesperado." };
  return aplicarResultado(parser(texto), banco, hashArquivo, contaId);
}

const processarSchema = z.object({ contaId: z.string().min(1), senha: z.string().optional() });

importacaoExtratoRouter.post("/processar", upload.single("arquivo"), async (req, res) => {
  const parsed = processarSchema.safeParse(req.body);
  if (!parsed.success || !req.file) {
    res.status(400).json({ error: "Arquivo e contaId são obrigatórios" });
    return;
  }
  const { contaId, senha } = parsed.data;
  const arquivo = req.file;

  if (arquivo.originalname.toLowerCase().endsWith(".pdf")) {
    const extraido = await extrairTextoPdf(arquivo.buffer, senha);
    if (extraido.tipo === "senha_necessaria") return void res.json({ tipo: "senha_necessaria" } satisfies RespostaProcessamento);
    if (extraido.tipo === "senha_incorreta") return void res.json({ tipo: "senha_incorreta" } satisfies RespostaProcessamento);
    if (extraido.tipo === "falha") return void res.json({ tipo: "erro", motivo: extraido.motivo } satisfies RespostaProcessamento);
    res.json(await processarTexto(extraido.texto, arquivo.originalname, contaId));
    return;
  }

  res.json(await processarTexto(arquivo.buffer.toString("utf-8"), arquivo.originalname, contaId));
});

const mapearCsvSchema = z.object({
  contaId: z.string().min(1),
  textoArquivo: z.string().min(1),
  cabecalho: z.array(z.string()),
  indiceData: z.number().int().min(0),
  indiceDescricao: z.number().int().min(0),
  indiceValor: z.number().int().min(0).nullable(),
  indiceDebito: z.number().int().min(0).nullable(),
  indiceCredito: z.number().int().min(0).nullable(),
  formatoData: z.enum(["DMY", "YMD"]),
});

importacaoExtratoRouter.post("/mapear-csv", async (req, res) => {
  const parsed = mapearCsvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { contaId, textoArquivo, cabecalho, ...colunas } = parsed.data;
  const assinatura = assinaturaDoCabecalhoCsv(cabecalho);
  const mapeamento: MapeamentoColunasCsv = { assinaturaCabecalho: assinatura, ...colunas };

  await prisma.mapeamentoCsv.upsert({
    where: { assinaturaCabecalho: assinatura },
    create: mapeamento,
    update: colunas,
  });

  const hashArquivo = calcularHashArquivo(textoArquivo);
  res.json(await aplicarResultado(parseExtratoCsv(textoArquivo, mapeamento), "CSV_GENERICO", hashArquivo, contaId));
});

const linhaExtratoSchema = z.object({
  data: z.string(),
  descricaoOriginal: z.string(),
  valorCentavos: z.number().int(),
  ordemNoDia: z.number().int(),
});

const previewMesSchema = z.object({
  contaId: z.string().min(1),
  linhas: z.array(linhaExtratoSchema),
  mes: z.string().optional(),
});

importacaoExtratoRouter.post("/preview-mes", async (req, res) => {
  const parsed = previewMesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { contaId, linhas, mes } = parsed.data;
  const filtradas = mes ? linhas.filter((l) => l.data.startsWith(mes)) : linhas;
  const itens = await montarItensExtrato(contaId, filtradas, hoje());
  res.json({ itens });
});

const itemConfirmacaoSchema = z.object({
  linha: linhaExtratoSchema,
  hash: z.string(),
  jaImportada: z.boolean(),
  incluida: z.boolean(),
  categoriaId: z.string().nullable(),
  vinculoAceito: z.boolean(),
  cartaoSugeridoId: z.string().nullable(),
  competenciaSugerida: z.string().nullable(),
  contaSugeridaId: z.string().nullable(),
  lancamentoParaSubstituirId: z.string().nullable(),
  contaEscolhidaParaTransferenciaId: z.string().nullable(),
  cartaoEscolhidoParaFaturaId: z.string().nullable(),
});

const confirmarSchema = z.object({
  contaId: z.string().min(1),
  banco: z.string(),
  hashArquivo: z.string(),
  arquivoNome: z.string().default("extrato"),
  itens: z.array(itemConfirmacaoSchema),
});

importacaoExtratoRouter.post("/confirmar", async (req, res) => {
  const parsed = confirmarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { contaId, banco, hashArquivo, arquivoNome, itens } = parsed.data;
  const resultado = await confirmarImportacaoExtrato(
    contaId,
    banco as BancoLayout,
    hashArquivo,
    arquivoNome,
    itens as ItemConfirmacaoExtrato[],
    hoje(),
  );
  res.json(resultado);
});
