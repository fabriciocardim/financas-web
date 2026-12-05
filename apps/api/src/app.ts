import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env.js";
import { authRouter } from "./routes/auth.js";
import { membrosRouter } from "./routes/membros.js";
import { gruposRouter } from "./routes/grupos.js";
import { categoriasRouter } from "./routes/categorias.js";
import { contasRouter } from "./routes/contas.js";
import { cartoesRouter } from "./routes/cartoes.js";
import { lancamentosRouter } from "./routes/lancamentos.js";
import { orcamentoRouter } from "./routes/orcamento.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { ativosRouter } from "./routes/ativos.js";
import { patrimonioRouter } from "./routes/patrimonio.js";
import { importacaoExtratoRouter } from "./routes/importacao-extrato.js";
import { importacaoFaturaRouter } from "./routes/importacao-fatura.js";
import { backupRouter } from "./routes/backup.js";
import { painelInicioRouter } from "./routes/painel-inicio.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.webOrigin, credentials: true }));
  app.use(express.json({ limit: "50mb" })); // POST /api/backup/confirmar ecoa o dump inteiro do backup
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/membros", membrosRouter);
  app.use("/api/grupos", gruposRouter);
  app.use("/api/categorias", categoriasRouter);
  app.use("/api/contas", contasRouter);
  app.use("/api/cartoes", cartoesRouter);
  app.use("/api/lancamentos", lancamentosRouter);
  app.use("/api/orcamento", orcamentoRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/ativos", ativosRouter);
  app.use("/api/patrimonio", patrimonioRouter);
  app.use("/api/importacao/extrato", importacaoExtratoRouter);
  app.use("/api/importacao/fatura", importacaoFaturaRouter);
  app.use("/api/backup", backupRouter);
  app.use("/api/painel-inicio", painelInicioRouter);

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  });

  return app;
}
