import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../lib/auth.js";
import * as svc from "../lib/orcamento-service.js";

export const orcamentoRouter = Router();
orcamentoRouter.use(requireAuth);

orcamentoRouter.get("/anos/primeiro", async (_req, res) => {
  res.json({ ano: await svc.primeiroAno() });
});

orcamentoRouter.get("/:ano", async (req, res) => {
  const ano = Number(req.params.ano);
  res.json(await svc.listAno(ano));
});

orcamentoRouter.get("/:ano/realizado/:mes", async (req, res) => {
  res.json(await svc.realizadoPorCategoria(req.params.mes));
});

const mediaSchema = z.object({
  referencia: z.string().regex(/^\d{4}-\d{2}$/),
  quantidade: z.union([z.literal(3), z.literal(6), z.literal(12)]),
  fechados: z.coerce.boolean().default(false),
});

orcamentoRouter.get("/media/sugerida", async (req, res) => {
  const parsed = mediaSchema.safeParse({
    referencia: req.query.referencia,
    quantidade: Number(req.query.quantidade),
    fechados: req.query.fechados,
  });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { referencia, quantidade, fechados } = parsed.data;
  const meses = fechados
    ? svc.mesesFechados(referencia + "-01", quantidade)
    : svc.mesesAnteriores(referencia, quantidade);
  res.json(await svc.mediaGastoPorCategoria(meses));
});

const valorSchema = z.object({ valorCentavos: z.number().int() });

orcamentoRouter.put("/:ano/categorias/:categoriaId/padrao", async (req, res) => {
  const parsed = valorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const resultado = await svc.definirPadrao(req.params.categoriaId, Number(req.params.ano), parsed.data.valorCentavos);
  res.json(resultado);
});

orcamentoRouter.put("/:ano/categorias/:categoriaId/meses/:mes", async (req, res) => {
  const parsed = valorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const item = await svc.definirMes(
    req.params.categoriaId,
    Number(req.params.ano),
    Number(req.params.mes),
    parsed.data.valorCentavos,
  );
  res.json(item);
});

orcamentoRouter.post("/:ano/categorias/:categoriaId/meses/:mes/restaurar-padrao", async (req, res) => {
  try {
    const item = await svc.restaurarPadrao(req.params.categoriaId, Number(req.params.ano), Number(req.params.mes));
    res.json(item);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

const aplicarSchema = z.object({ valorCentavos: z.number().int(), mesInicial: z.number().int().min(1).max(12) });

orcamentoRouter.post("/:ano/categorias/:categoriaId/aplicar", async (req, res) => {
  const parsed = aplicarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const quantidade = await svc.aplicarAPartirDe(
    req.params.categoriaId,
    Number(req.params.ano),
    parsed.data.mesInicial,
    parsed.data.valorCentavos,
  );
  res.json({ mesesEscritos: quantidade });
});

orcamentoRouter.get("/:ano/categorias/:categoriaId/aplicar/preview", async (req, res) => {
  const mesInicial = Number(req.query.mesInicial);
  const valorCentavos = Number(req.query.valorCentavos);
  const n = await svc.contarSubstituicoes(req.params.categoriaId, Number(req.params.ano), mesInicial, valorCentavos);
  res.json({ substituicoes: n });
});

orcamentoRouter.post("/:ano/copiar-de/:anoOrigem", async (req, res) => {
  try {
    const resultado = await svc.copiarDoAno(Number(req.params.anoOrigem), Number(req.params.ano));
    res.json(resultado);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

orcamentoRouter.post("/:ano/forcar-padrao", async (req, res) => {
  res.json(await svc.forcarPadrao(Number(req.params.ano)));
});

orcamentoRouter.get("/:ano/forcar-padrao/preview", async (req, res) => {
  res.json(await svc.contarForcarPadrao(Number(req.params.ano)));
});
