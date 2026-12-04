import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../lib/auth.js";
import { TIPO_LANCAMENTO } from "../lib/enums.js";
import { sinalCorreto, validarInvariantes } from "../lib/lancamento-rules.js";
import { avancar, deCartao, deConta, mesAtualIso } from "../lib/competencia.js";
import { splitEvenly } from "../lib/money.js";

export const lancamentosRouter = Router();
lancamentosRouter.use(requireAuth);

async function membroPadrao(contaId?: string | null, cartaoId?: string | null): Promise<string> {
  if (contaId) {
    const conta = await prisma.conta.findUniqueOrThrow({ where: { id: contaId } });
    return conta.titularId;
  }
  if (cartaoId) {
    const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: cartaoId } });
    return cartao.titularId;
  }
  throw new Error("Informe conta ou cartão para derivar o membro padrão");
}

// RN-16: a tela Lançamentos só lista lançamentos de CONTA (nunca de cartão).
const SOMENTE_DE_CONTA = { contaId: { not: null } } as const;

lancamentosRouter.get("/mes-inicial", async (_req, res) => {
  const ultimo = await prisma.lancamento.findFirst({
    where: { ...SOMENTE_DE_CONTA, data: { lte: new Date() } },
    orderBy: { data: "desc" },
  });
  res.json({ mes: ultimo ? deConta(ultimo.data.toISOString()) : mesAtualIso() });
});

lancamentosRouter.get("/ultimo", async (_req, res) => {
  const ultimo = await prisma.lancamento.findFirst({ orderBy: { createdAt: "desc" } });
  res.json(ultimo);
});

lancamentosRouter.get("/", async (req, res) => {
  const mes = typeof req.query.mes === "string" ? req.query.mes : undefined;
  const contaId = typeof req.query.contaId === "string" ? req.query.contaId : undefined;
  const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;

  const where: Record<string, unknown> = { ...SOMENTE_DE_CONTA };
  if (mes) {
    const inicio = new Date(`${mes}-01T00:00:00.000Z`);
    const fim = new Date(avancar(mes, 1) + "-01T00:00:00.000Z");
    where.data = { gte: inicio, lt: fim };
  }
  if (contaId) where.contaId = contaId;
  if (busca) where.descricao = { contains: busca };

  const lancamentos = await prisma.lancamento.findMany({
    where,
    include: { categoria: true, conta: true, membro: true },
    orderBy: { data: "desc" },
  });
  res.json(lancamentos);
});

lancamentosRouter.get("/:id", async (req, res) => {
  const lancamento = await prisma.lancamento.findUnique({
    where: { id: req.params.id },
    include: { categoria: true, conta: true, cartao: true, membro: true },
  });
  if (!lancamento) {
    res.status(404).json({ error: "Não encontrado" });
    return;
  }
  res.json(lancamento);
});

const criarSchema = z.object({
  data: z.coerce.date(),
  descricao: z.string().min(1),
  valorCentavos: z.number().int(),
  tipo: z.enum(TIPO_LANCAMENTO),
  categoriaId: z.string().nullable().optional(),
  contaId: z.string().nullable().optional(),
  cartaoId: z.string().nullable().optional(),
  membroId: z.string().optional(),
  observacao: z.string().nullable().optional(),
  numeroParcelas: z.number().int().min(1).default(1),
});

lancamentosRouter.post("/", async (req, res) => {
  const parsed = criarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const input = parsed.data;

  try {
    validarInvariantes(input);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
    return;
  }

  const membroId = input.membroId ?? (await membroPadrao(input.contaId, input.cartaoId));
  const dataIso = input.data.toISOString().slice(0, 10);

  // RN-03: lançamento de cartão usa a competência da fatura (mês do vencimento), não o mês da data.
  let competenciaBase: string;
  if (input.cartaoId) {
    const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: input.cartaoId } });
    competenciaBase = deCartao(dataIso, cartao.diaFechamento, cartao.diaVencimento);
  } else {
    competenciaBase = deConta(dataIso);
  }

  if (input.cartaoId && input.numeroParcelas > 1) {
    const n = input.numeroParcelas;
    const grupoParcelamentoId = randomUUID();
    const valores = splitEvenly(sinalCorreto(input.valorCentavos, input.tipo), n);
    const parcelas = await prisma.$transaction(
      valores.map((valorCentavos, i) =>
        prisma.lancamento.create({
          data: {
            data: input.data,
            competencia: avancar(competenciaBase, i),
            descricao: input.descricao,
            valorCentavos,
            tipo: input.tipo,
            categoriaId: input.categoriaId ?? null,
            cartaoId: input.cartaoId,
            membroId,
            observacao: input.observacao ?? null,
            parcelaNumero: i + 1,
            parcelaTotal: n,
            grupoParcelamentoId,
          },
        }),
      ),
    );
    res.status(201).json(parcelas);
    return;
  }

  const lancamento = await prisma.lancamento.create({
    data: {
      data: input.data,
      competencia: competenciaBase,
      descricao: input.descricao,
      valorCentavos: sinalCorreto(input.valorCentavos, input.tipo),
      tipo: input.tipo,
      categoriaId: input.categoriaId ?? null,
      contaId: input.contaId ?? null,
      cartaoId: input.cartaoId ?? null,
      membroId,
      observacao: input.observacao ?? null,
    },
  });
  res.status(201).json(lancamento);
});

const atualizarSchema = z.object({
  data: z.coerce.date().optional(),
  descricao: z.string().min(1).optional(),
  valorCentavos: z.number().int().optional(),
  categoriaId: z.string().nullable().optional(),
  observacao: z.string().nullable().optional(),
});

lancamentosRouter.put("/:id", async (req, res) => {
  const existente = await prisma.lancamento.findUnique({ where: { id: req.params.id } });
  if (!existente) {
    res.status(404).json({ error: "Não encontrado" });
    return;
  }
  const parsed = atualizarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const input = parsed.data;

  try {
    validarInvariantes({
      tipo: existente.tipo as any,
      categoriaId: input.categoriaId ?? existente.categoriaId,
      contaId: existente.contaId,
      cartaoId: existente.cartaoId,
    });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
    return;
  }

  const valorCentavos =
    input.valorCentavos !== undefined
      ? sinalCorreto(input.valorCentavos, existente.tipo as any, existente.estornoDeId)
      : undefined;

  let competencia: string | undefined;
  if (input.data) {
    const dataIso = input.data.toISOString().slice(0, 10);
    if (existente.cartaoId) {
      const cartao = await prisma.cartao.findUniqueOrThrow({ where: { id: existente.cartaoId } });
      competencia = deCartao(dataIso, cartao.diaFechamento, cartao.diaVencimento);
    } else {
      competencia = deConta(dataIso);
    }
  }

  const lancamento = await prisma.lancamento.update({
    where: { id: req.params.id },
    data: {
      data: input.data,
      competencia,
      descricao: input.descricao,
      valorCentavos,
      categoriaId: input.categoriaId,
      observacao: input.observacao,
    },
  });
  res.json(lancamento);
});

lancamentosRouter.delete("/:id", async (req, res) => {
  const lancamento = await prisma.lancamento.findUnique({ where: { id: req.params.id } });
  if (!lancamento) {
    res.status(404).json({ error: "Não encontrado" });
    return;
  }
  if (lancamento.transferenciaId) {
    const par = await prisma.lancamento.findMany({ where: { transferenciaId: lancamento.transferenciaId } });
    await prisma.lancamento.deleteMany({ where: { transferenciaId: lancamento.transferenciaId } });
    res.json({ apagados: par });
    return;
  }
  await prisma.lancamento.delete({ where: { id: req.params.id } });
  res.json({ apagados: [lancamento] });
});

const restaurarSchema = z.object({
  lancamentos: z.array(z.record(z.any())).min(1),
});

lancamentosRouter.post("/restaurar", async (req, res) => {
  const parsed = restaurarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const recriados = await prisma.$transaction(
    parsed.data.lancamentos.map((l) =>
      prisma.lancamento.create({
        data: {
          id: l.id,
          data: new Date(l.data),
          competencia: l.competencia,
          descricaoOriginal: l.descricaoOriginal ?? null,
          descricao: l.descricao,
          valorCentavos: l.valorCentavos,
          tipo: l.tipo,
          categoriaId: l.categoriaId ?? null,
          contaId: l.contaId ?? null,
          cartaoId: l.cartaoId ?? null,
          membroId: l.membroId,
          origem: l.origem ?? "MANUAL",
          parcelaNumero: l.parcelaNumero ?? null,
          parcelaTotal: l.parcelaTotal ?? null,
          grupoParcelamentoId: l.grupoParcelamentoId ?? null,
          estornoDeId: l.estornoDeId ?? null,
          observacao: l.observacao ?? null,
          transferenciaId: l.transferenciaId ?? null,
        },
      }),
    ),
  );
  res.status(201).json(recriados);
});

const transferenciaSchema = z.object({
  origemContaId: z.string().min(1),
  destinoContaId: z.string().min(1),
  valorCentavos: z.number().int().positive(),
  data: z.coerce.date(),
  observacao: z.string().nullable().optional(),
});

lancamentosRouter.post("/transferencias", async (req, res) => {
  const parsed = transferenciaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { origemContaId, destinoContaId, valorCentavos, data, observacao } = parsed.data;
  if (origemContaId === destinoContaId) {
    res.status(400).json({ error: "Conta de origem e destino devem ser diferentes" });
    return;
  }

  const [origem, destino] = await Promise.all([
    prisma.conta.findUnique({ where: { id: origemContaId } }),
    prisma.conta.findUnique({ where: { id: destinoContaId } }),
  ]);
  if (!origem || !destino) {
    res.status(400).json({ error: "Conta de origem ou destino não existe" });
    return;
  }

  const transferenciaId = randomUUID();
  const competencia = deConta(data.toISOString().slice(0, 10));
  const abs = Math.abs(valorCentavos);

  const [saida, entrada] = await prisma.$transaction([
    prisma.lancamento.create({
      data: {
        data,
        competencia,
        descricao: "Transferência",
        valorCentavos: -abs,
        tipo: "TRANSFERENCIA",
        contaId: origemContaId,
        membroId: origem.titularId,
        transferenciaId,
        observacao: observacao ?? null,
      },
    }),
    prisma.lancamento.create({
      data: {
        data,
        competencia,
        descricao: "Transferência",
        valorCentavos: abs,
        tipo: "TRANSFERENCIA",
        contaId: destinoContaId,
        membroId: destino.titularId,
        transferenciaId,
        observacao: observacao ?? null,
      },
    }),
  ]);
  res.status(201).json({ saida, entrada });
});

const atualizarTransferenciaSchema = z.object({
  valorCentavos: z.number().int().positive(),
  data: z.coerce.date(),
  descricao: z.string().min(1),
});

lancamentosRouter.put("/transferencias/:transferenciaId", async (req, res) => {
  const parsed = atualizarTransferenciaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const pernas = await prisma.lancamento.findMany({
    where: { transferenciaId: req.params.transferenciaId },
  });
  if (pernas.length !== 2) {
    res.status(404).json({ error: "Transferência não encontrada" });
    return;
  }
  const { valorCentavos, data, descricao } = parsed.data;
  const abs = Math.abs(valorCentavos);
  const competencia = deConta(data.toISOString().slice(0, 10));

  const atualizadas = await prisma.$transaction(
    pernas.map((perna) =>
      prisma.lancamento.update({
        where: { id: perna.id },
        data: {
          valorCentavos: perna.valorCentavos < 0 ? -abs : abs,
          data,
          competencia,
          descricao,
        },
      }),
    ),
  );
  res.json(atualizadas);
});

const transformarSchema = z.object({ contaDestinoId: z.string().min(1) });

lancamentosRouter.post("/:id/transformar-em-transferencia", async (req, res) => {
  const parsed = transformarSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const original = await prisma.lancamento.findUnique({ where: { id: req.params.id } });
  if (!original || !original.contaId || (original.tipo !== "RECEITA" && original.tipo !== "DESPESA")) {
    res.status(400).json({ error: "Só é possível transformar receita/despesa de conta" });
    return;
  }
  const destino = await prisma.conta.findUnique({ where: { id: parsed.data.contaDestinoId } });
  if (!destino) {
    res.status(400).json({ error: "Conta destino não existe" });
    return;
  }

  const transferenciaId = randomUUID();
  const abs = Math.abs(original.valorCentavos);
  const contaAtualId = original.contaId;
  const contaAtual = await prisma.conta.findUniqueOrThrow({ where: { id: contaAtualId } });

  const saidaFicaNaAtual = original.tipo === "DESPESA";
  const origemId = saidaFicaNaAtual ? contaAtualId : parsed.data.contaDestinoId;
  const destinoId = saidaFicaNaAtual ? parsed.data.contaDestinoId : contaAtualId;
  const origemTitular = saidaFicaNaAtual ? contaAtual.titularId : destino.titularId;
  const destinoTitular = saidaFicaNaAtual ? destino.titularId : contaAtual.titularId;

  const [, saida, entrada] = await prisma.$transaction([
    prisma.lancamento.delete({ where: { id: original.id } }),
    prisma.lancamento.create({
      data: {
        data: original.data,
        competencia: original.competencia,
        descricao: "Transferência",
        valorCentavos: -abs,
        tipo: "TRANSFERENCIA",
        contaId: origemId,
        membroId: origemTitular,
        transferenciaId,
        observacao: original.observacao,
      },
    }),
    prisma.lancamento.create({
      data: {
        data: original.data,
        competencia: original.competencia,
        descricao: "Transferência",
        valorCentavos: abs,
        tipo: "TRANSFERENCIA",
        contaId: destinoId,
        membroId: destinoTitular,
        transferenciaId,
        observacao: original.observacao,
      },
    }),
  ]);
  res.status(201).json({ saida, entrada });
});

lancamentosRouter.delete("/mes/:anoMes", async (req, res) => {
  const inicio = new Date(`${req.params.anoMes}-01T00:00:00.000Z`);
  const fim = new Date(avancar(req.params.anoMes, 1) + "-01T00:00:00.000Z");
  const resultado = await prisma.lancamento.deleteMany({
    where: { data: { gte: inicio, lt: fim } },
  });
  res.json(resultado);
});

lancamentosRouter.delete("/", async (_req, res) => {
  const resultado = await prisma.lancamento.deleteMany({});
  res.json(resultado);
});
