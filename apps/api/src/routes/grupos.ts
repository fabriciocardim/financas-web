import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";

export const gruposRouter = Router();
gruposRouter.use(requireAuth);

gruposRouter.get("/", async (_req, res) => {
  const grupos = await prisma.grupo.findMany({
    orderBy: { ordem: "asc" },
    include: {
      categorias: {
        where: { arquivada: false },
        orderBy: { nome: "asc" },
      },
    },
  });
  res.json(grupos);
});
