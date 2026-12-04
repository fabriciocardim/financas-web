import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { AUTH_COOKIE, requireAuth, signSession } from "../lib/auth.js";
import { env } from "../env.js";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(1),
});

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.nodeEnv === "production",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const { email, senha } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { membro: true },
  });
  if (!user || !(await bcrypt.compare(senha, user.passwordHash))) {
    res.status(401).json({ error: "E-mail ou senha inválidos" });
    return;
  }

  const token = signSession({ userId: user.id, membroId: user.membroId });
  res.cookie(AUTH_COOKIE, token, cookieOptions);
  res.json({
    userId: user.id,
    membroId: user.membroId,
    nome: user.membro.nome,
    email: user.email,
  });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(AUTH_COOKIE);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.session!.userId },
    include: { membro: true },
  });
  if (!user) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }
  res.json({
    userId: user.id,
    membroId: user.membroId,
    nome: user.membro.nome,
    email: user.email,
  });
});
