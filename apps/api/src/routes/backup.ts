import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { requireAuth } from "../lib/auth.js";
import { exportarBackup, validarParaRestaurar, confirmarRestauracao, ultimoBackupEm } from "../lib/backup-service.js";
import { TABELAS_BACKUP, type Dump } from "../lib/backup-snapshot.js";

export const backupRouter = Router();
backupRouter.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

backupRouter.get("/status", async (_req, res) => {
  res.json({ ultimoBackupEm: await ultimoBackupEm() });
});

const exportarSchema = z.object({ senha: z.string().min(1, "Senha obrigatória") });

backupRouter.post("/exportar", async (req, res) => {
  const parsed = exportarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Senha obrigatória para exportar um backup" });
    return;
  }
  const backup = await exportarBackup(parsed.data.senha);
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${backup.nomeArquivo}"`);
  res.send(backup.bytes);
});

const validarSchema = z.object({ senha: z.string().min(1) });

backupRouter.post("/validar", upload.single("arquivo"), (req, res) => {
  const parsed = validarSchema.safeParse(req.body);
  if (!parsed.success || !req.file) {
    res.status(400).json({ error: "Arquivo e senha são obrigatórios" });
    return;
  }
  const resultado = validarParaRestaurar(req.file.buffer, parsed.data.senha);
  res.json(resultado);
});

const linhaSchema = z.record(z.string(), z.union([z.string(), z.number(), z.null()]));
const dumpSchema = z.record(z.string(), z.array(linhaSchema));

backupRouter.post("/confirmar", async (req, res) => {
  const parsed = dumpSchema.safeParse(req.body.dump);
  if (!parsed.success) {
    res.status(400).json({ error: "Dump inválido" });
    return;
  }
  const dump: Dump = Object.fromEntries(TABELAS_BACKUP.map((t) => [t, parsed.data[t] ?? []])) as Dump;
  const contagemPorTabela = await confirmarRestauracao(dump);
  res.json({ contagemPorTabela });
});
