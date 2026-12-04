import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { NATUREZA_CATEGORIA, RECORRENCIA_CATEGORIA } from "../lib/enums.js";

export const categoriasRouter = Router();
categoriasRouter.use(requireAuth);

const categoriaSchema = z.object({
  nome: z.string().min(1),
  grupoId: z.string().min(1),
  natureza: z.enum(NATUREZA_CATEGORIA).default("VARIAVEL"),
  recorrencia: z.enum(RECORRENCIA_CATEGORIA).default("NENHUMA"),
  diaEsperado: z.number().int().min(1).max(31).nullable().optional(),
});

categoriasRouter.get("/", async (req, res) => {
  const incluirArquivadas = req.query.incluirArquivadas === "true";
  const categorias = await prisma.categoria.findMany({
    where: incluirArquivadas ? undefined : { arquivada: false },
    include: { grupo: true },
    orderBy: [{ grupo: { ordem: "asc" } }, { nome: "asc" }],
  });
  res.json(categorias);
});

categoriasRouter.post("/", async (req, res) => {
  const parsed = categoriaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const categoria = await prisma.categoria.create({ data: parsed.data });
  res.status(201).json(categoria);
});

categoriasRouter.put("/:id", async (req, res) => {
  const parsed = categoriaSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const categoria = await prisma.categoria.update({
    where: { id: req.params.id },
    data: parsed.data,
  });
  res.json(categoria);
});

categoriasRouter.post("/:id/arquivar", async (req, res) => {
  const categoria = await prisma.categoria.update({
    where: { id: req.params.id },
    data: { arquivada: true },
  });
  res.json(categoria);
});

categoriasRouter.post("/:id/desarquivar", async (req, res) => {
  const categoria = await prisma.categoria.update({
    where: { id: req.params.id },
    data: { arquivada: false },
  });
  res.json(categoria);
});

// Exclusão física só é permitida sem nenhum lançamento vinculado; senão, usar "arquivar".
categoriasRouter.delete("/:id", async (req, res) => {
  const total = await prisma.lancamento.count({ where: { categoriaId: req.params.id } });
  if (total > 0) {
    res.status(409).json({ error: "Categoria tem lançamentos vinculados. Arquive em vez de excluir." });
    return;
  }
  await prisma.categoria.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});
