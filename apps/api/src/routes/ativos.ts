import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { TIPO_ATIVO } from "../lib/enums.js";

export const ativosRouter = Router();
ativosRouter.use(requireAuth);

const ativoSchema = z.object({
  tipo: z.enum(TIPO_ATIVO),
  nome: z.string().min(1),
  titularId: z.string().min(1),
  valorAquisicaoCentavos: z.number().int(),
  dataAquisicao: z.coerce.date(),
});

const atualizarAtivoSchema = ativoSchema.omit({ tipo: true }).partial();

ativosRouter.get("/", async (req, res) => {
  const incluirArquivados = req.query.incluirArquivados === "true";
  const ativos = await prisma.ativo.findMany({
    where: incluirArquivados ? undefined : { arquivado: false },
    include: { titular: true },
    orderBy: { nome: "asc" },
  });
  res.json(ativos);
});

ativosRouter.post("/", async (req, res) => {
  const parsed = ativoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const ativo = await prisma.ativo.create({ data: parsed.data });
  res.status(201).json(ativo);
});

ativosRouter.put("/:id", async (req, res) => {
  const parsed = atualizarAtivoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const ativo = await prisma.ativo.update({ where: { id: req.params.id }, data: parsed.data });
  res.json(ativo);
});

ativosRouter.post("/:id/arquivar", async (req, res) => {
  const ativo = await prisma.ativo.update({ where: { id: req.params.id }, data: { arquivado: true } });
  res.json(ativo);
});

ativosRouter.post("/:id/reativar", async (req, res) => {
  const ativo = await prisma.ativo.update({ where: { id: req.params.id }, data: { arquivado: false } });
  res.json(ativo);
});

ativosRouter.get("/:id/avaliacoes", async (req, res) => {
  const avaliacoes = await prisma.avaliacaoAtivo.findMany({
    where: { ativoId: req.params.id },
    orderBy: { competencia: "desc" },
  });
  res.json(avaliacoes);
});

const avaliacaoSchema = z.object({
  competencia: z.string().regex(/^\d{4}-\d{2}$/),
  valorCentavos: z.number().int(),
});

ativosRouter.put("/:id/avaliacoes/:competencia", async (req, res) => {
  const parsed = avaliacaoSchema.safeParse({ ...req.body, competencia: req.params.competencia });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const avaliacao = await prisma.avaliacaoAtivo.upsert({
    where: { ativoId_competencia: { ativoId: req.params.id, competencia: parsed.data.competencia } },
    create: { ativoId: req.params.id, competencia: parsed.data.competencia, valorCentavos: parsed.data.valorCentavos },
    update: { valorCentavos: parsed.data.valorCentavos },
  });
  res.json(avaliacao);
});
