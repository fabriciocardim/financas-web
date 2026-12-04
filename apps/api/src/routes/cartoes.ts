import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { deCartao, mesAtualIso } from "../lib/competencia.js";
import { sinalCorreto, validarInvariantes } from "../lib/lancamento-rules.js";
import { jaPagou, resumoFatura } from "../lib/fatura-service.js";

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

cartoesRouter.get("/:id/competencia-atual", async (req, res) => {
  const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: req.params.id } });
  const hoje = new Date().toISOString().slice(0, 10);
  res.json({ competencia: deCartao(hoje, cartao.diaFechamento, cartao.diaVencimento) });
});

cartoesRouter.get("/:id/faturas/:competencia", async (req, res) => {
  const { id: cartaoId, competencia } = req.params;
  const [resumo, lancamentos] = await Promise.all([
    resumoFatura(cartaoId, competencia),
    prisma.lancamento.findMany({
      where: { cartaoId, competencia, tipo: { in: ["DESPESA", "RECEITA"] } },
      include: { categoria: true, membro: true },
      orderBy: { data: "desc" },
    }),
  ]);
  res.json({ resumo, lancamentos });
});

const pagarFaturaSchema = z.object({
  contaId: z.string().min(1),
  valorCentavos: z.number().int().positive(),
  data: z.coerce.date(),
  membroId: z.string().optional(),
  observacao: z.string().nullable().optional(),
});

cartoesRouter.post("/:id/faturas/:competencia/pagar", async (req, res) => {
  const { id: cartaoId, competencia } = req.params;
  const parsed = pagarFaturaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  if (await jaPagou(cartaoId, competencia)) {
    res.status(409).json({ error: "Fatura já foi paga" });
    return;
  }
  const input = parsed.data;
  try {
    validarInvariantes({ tipo: "PAGAMENTO_FATURA", categoriaId: null, contaId: input.contaId, cartaoId });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
    return;
  }
  const conta = await prisma.conta.findUniqueOrThrow({ where: { id: input.contaId } });
  const membroId = input.membroId ?? conta.titularId;

  const lancamento = await prisma.lancamento.create({
    data: {
      data: input.data,
      competencia,
      descricao: "Pagamento de fatura",
      valorCentavos: sinalCorreto(input.valorCentavos, "PAGAMENTO_FATURA"),
      tipo: "PAGAMENTO_FATURA",
      contaId: input.contaId,
      cartaoId,
      membroId,
      observacao: input.observacao ?? null,
    },
  });
  res.status(201).json(lancamento);
});
