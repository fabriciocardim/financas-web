import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../lib/auth.js";
import { informarSaldoReal, marcarConferida, desmarcarConferida, resumoDoMes } from "../lib/patrimonio-service.js";
import { mesAtualIso } from "../lib/competencia.js";

export const patrimonioRouter = Router();
patrimonioRouter.use(requireAuth);

patrimonioRouter.get("/resumo", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  const hoje = new Date().toISOString().slice(0, 10);
  const resumo = await resumoDoMes(mes, hoje);
  res.json(resumo);
});

const saldoRealSchema = z.object({ saldoRealCentavos: z.number().int() });

patrimonioRouter.post("/contas/:contaId/informar-saldo", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  const parsed = saldoRealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  await informarSaldoReal(req.params.contaId, mes, parsed.data.saldoRealCentavos);
  res.json({ ok: true });
});

patrimonioRouter.post("/contas/:contaId/confirmar", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  await marcarConferida(req.params.contaId, mes);
  res.json({ ok: true });
});

patrimonioRouter.delete("/contas/:contaId/confirmar", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : mesAtualIso();
  await desmarcarConferida(req.params.contaId, mes);
  res.json({ ok: true });
});
