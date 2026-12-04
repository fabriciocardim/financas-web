import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";

export const cartoesRouter = Router();
cartoesRouter.use(requireAuth);

const cartaoSchema = z.object({
  nome: z.string().min(1),
  bandeira: z.string().nullable().optional(),
  final4: z
    .string()
    .regex(/^\d{4}$/, "Deve ter exatamente 4 dígitos")
    .nullable()
    .optional(),
  titularId: z.string().min(1),
  diaFechamento: z.number().int().min(1).max(31),
  diaVencimento: z.number().int().min(1).max(31),
  contaPagamentoId: z.string().min(1),
  limiteCentavos: z.number().int().nullable().optional(),
  ativo: z.boolean().optional(),
});

async function validarContaPagamento(contaPagamentoId: string) {
  const conta = await prisma.conta.findUnique({ where: { id: contaPagamentoId } });
  return conta != null;
}

cartoesRouter.get("/", async (req, res) => {
  const incluirInativos = req.query.incluirInativos === "true";
  const cartoes = await prisma.cartao.findMany({
    where: incluirInativos ? undefined : { ativo: true },
    include: { titular: true, contaPagamento: true },
    orderBy: { nome: "asc" },
  });
  res.json(cartoes);
});

cartoesRouter.post("/", async (req, res) => {
  const parsed = cartaoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  if (!(await validarContaPagamento(parsed.data.contaPagamentoId))) {
    res.status(400).json({ error: "Conta de pagamento não existe" });
    return;
  }
  const cartao = await prisma.cartao.create({ data: parsed.data });
  res.status(201).json(cartao);
});

cartoesRouter.put("/:id", async (req, res) => {
  const parsed = cartaoSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  if (parsed.data.contaPagamentoId && !(await validarContaPagamento(parsed.data.contaPagamentoId))) {
    res.status(400).json({ error: "Conta de pagamento não existe" });
    return;
  }
  const cartao = await prisma.cartao.update({
    where: { id: req.params.id },
    data: parsed.data,
  });
  res.json(cartao);
});

cartoesRouter.post("/:id/arquivar", async (req, res) => {
  const cartao = await prisma.cartao.update({
    where: { id: req.params.id },
    data: { ativo: false },
  });
  res.json(cartao);
});

cartoesRouter.post("/:id/reativar", async (req, res) => {
  const cartao = await prisma.cartao.update({
    where: { id: req.params.id },
    data: { ativo: true },
  });
  res.json(cartao);
});
