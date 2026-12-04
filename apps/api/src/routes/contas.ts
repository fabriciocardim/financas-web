import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { TIPO_CONTA } from "../lib/enums.js";

export const contasRouter = Router();
contasRouter.use(requireAuth);

const contaSchema = z.object({
  nome: z.string().min(1),
  instituicao: z.string().nullable().optional(),
  tipo: z.enum(TIPO_CONTA),
  titularId: z.string().min(1),
  liquidezUsoImediato: z.boolean().default(true),
  saldoInicialCentavos: z.number().int().default(0),
  saldoInicialData: z.coerce.date().optional(),
  ativa: z.boolean().optional(),
  apareceNoPatrimonio: z.boolean().default(true),
});

async function comSaldoAtual(contaId: string, saldoInicial: number) {
  const agregado = await prisma.lancamento.aggregate({
    where: { contaId },
    _sum: { valorCentavos: true },
  });
  return saldoInicial + (agregado._sum.valorCentavos ?? 0);
}

contasRouter.get("/", async (req, res) => {
  const incluirInativas = req.query.incluirInativas === "true";
  const contas = await prisma.conta.findMany({
    where: incluirInativas ? undefined : { ativa: true },
    include: { titular: true },
    orderBy: { nome: "asc" },
  });
  const comSaldo = await Promise.all(
    contas.map(async (conta) => ({
      ...conta,
      saldoAtualCentavos: await comSaldoAtual(conta.id, conta.saldoInicialCentavos),
    })),
  );
  res.json(comSaldo);
});

contasRouter.post("/", async (req, res) => {
  const parsed = contaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const conta = await prisma.conta.create({ data: parsed.data });
  res.status(201).json(conta);
});

contasRouter.put("/:id", async (req, res) => {
  const parsed = contaSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  // saldoInicial/saldoInicialData são imutáveis após a criação da conta.
  const { saldoInicialCentavos, saldoInicialData, ...data } = parsed.data;
  const conta = await prisma.conta.update({
    where: { id: req.params.id },
    data,
  });
  res.json(conta);
});

// Saldo acumulado da conta até o fim do mês informado (para a tela de Lançamentos com filtro de conta).
contasRouter.get("/:id/saldo", async (req, res) => {
  const mes = typeof req.query.ate === "string" ? req.query.ate : new Date().toISOString().slice(0, 7);
  const conta = await prisma.conta.findUnique({ where: { id: req.params.id } });
  if (!conta) {
    res.status(404).json({ error: "Conta não encontrada" });
    return;
  }
  const [ano, m] = mes.split("-").map(Number);
  const fimDoMes = new Date(Date.UTC(ano, m, 1));
  const agregado = await prisma.lancamento.aggregate({
    where: { contaId: conta.id, data: { lt: fimDoMes } },
    _sum: { valorCentavos: true },
  });
  res.json({ saldoCentavos: conta.saldoInicialCentavos + (agregado._sum.valorCentavos ?? 0) });
});

// Conta nunca é excluída fisicamente (app original: só arquivar/reativar).
contasRouter.post("/:id/arquivar", async (req, res) => {
  const conta = await prisma.conta.update({
    where: { id: req.params.id },
    data: { ativa: false },
  });
  res.json(conta);
});

contasRouter.post("/:id/reativar", async (req, res) => {
  const conta = await prisma.conta.update({
    where: { id: req.params.id },
    data: { ativa: true },
  });
  res.json(conta);
});
