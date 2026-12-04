import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";

export const membrosRouter = Router();
membrosRouter.use(requireAuth);

membrosRouter.get("/", async (_req, res) => {
  const membros = await prisma.membro.findMany({ orderBy: { nome: "asc" } });
  res.json(membros);
});
