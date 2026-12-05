import { Router } from "express";
import { requireAuth } from "../lib/auth.js";
import { montarPainel, deveMostrarLembreteDeBackup } from "../lib/painel-inicio-service.js";
import { ultimoBackupEm } from "../lib/backup-service.js";

export const painelInicioRouter = Router();
painelInicioRouter.use(requireAuth);

painelInicioRouter.get("/", async (_req, res) => {
  const hoje = new Date().toISOString().slice(0, 10);
  const [painel, ultimoBackup] = await Promise.all([montarPainel(hoje), ultimoBackupEm()]);
  res.json({ ...painel, mostrarLembreteBackup: deveMostrarLembreteDeBackup(ultimoBackup, hoje) });
});
