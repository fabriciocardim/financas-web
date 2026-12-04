import { Router } from "express";
import { requireAuth } from "../lib/auth.js";
import { mesAtualIso } from "../lib/competencia.js";
import * as svc from "../lib/dashboard-service.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/mensal", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  const categoriaId = typeof req.query.categoriaId === "string" ? req.query.categoriaId : undefined;
  res.json(await svc.dashboardMensal(mes, categoriaId));
});

dashboardRouter.get("/saldo-em-contas", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  res.json({ saldoEmContas: await svc.saldoTotalContas(mes) });
});

dashboardRouter.get("/anual", async (req, res) => {
  const ano = req.query.ano ? Number(req.query.ano) : new Date().getFullYear();
  const categoriaId = typeof req.query.categoriaId === "string" ? req.query.categoriaId : undefined;
  res.json(await svc.dashboardAnual(ano, categoriaId));
});

dashboardRouter.get("/categorias/:categoriaId/detalhe", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  const tipo = req.query.tipo === "RECEITA" ? "RECEITA" : "DESPESA";
  res.json(await svc.detalheCategoria(req.params.categoriaId, mes, tipo));
});
