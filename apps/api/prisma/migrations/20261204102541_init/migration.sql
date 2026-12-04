-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "membroId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_membroId_fkey" FOREIGN KEY ("membroId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Membro" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "prefixo" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Conta" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "instituicao" TEXT,
    "tipo" TEXT NOT NULL,
    "titularId" TEXT NOT NULL,
    "liquidezUsoImediato" BOOLEAN NOT NULL DEFAULT true,
    "saldoInicialCentavos" INTEGER NOT NULL DEFAULT 0,
    "saldoInicialData" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Conta_titularId_fkey" FOREIGN KEY ("titularId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Cartao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "bandeira" TEXT,
    "final4" TEXT,
    "titularId" TEXT NOT NULL,
    "diaFechamento" INTEGER NOT NULL,
    "diaVencimento" INTEGER NOT NULL,
    "contaPagamentoId" TEXT,
    "limiteCentavos" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Cartao_titularId_fkey" FOREIGN KEY ("titularId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Cartao_contaPagamentoId_fkey" FOREIGN KEY ("contaPagamentoId") REFERENCES "Conta" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Grupo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "natureza" TEXT NOT NULL DEFAULT 'VARIAVEL',
    "recorrencia" TEXT NOT NULL DEFAULT 'NENHUMA',
    "diaEsperado" INTEGER,
    "arquivada" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Categoria_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Lancamento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "data" DATETIME NOT NULL,
    "competencia" TEXT NOT NULL,
    "descricaoOriginal" TEXT,
    "descricao" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "categoriaId" TEXT,
    "contaId" TEXT,
    "membroId" TEXT NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'MANUAL',
    "importacaoId" TEXT,
    "hashDedup" TEXT,
    "parcelaAtual" INTEGER,
    "parcelaTotal" INTEGER,
    "grupoParcelamentoId" TEXT,
    "estornoDeId" TEXT,
    "observacao" TEXT,
    "transferenciaParId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Lancamento_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lancamento_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "Conta" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lancamento_membroId_fkey" FOREIGN KEY ("membroId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OrcamentoItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    CONSTRAINT "OrcamentoItem_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_membroId_key" ON "User"("membroId");

-- CreateIndex
CREATE UNIQUE INDEX "Membro_prefixo_key" ON "Membro"("prefixo");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nome_grupoId_key" ON "Categoria"("nome", "grupoId");

-- CreateIndex
CREATE UNIQUE INDEX "Lancamento_transferenciaParId_key" ON "Lancamento"("transferenciaParId");

-- CreateIndex
CREATE INDEX "Lancamento_competencia_idx" ON "Lancamento"("competencia");

-- CreateIndex
CREATE INDEX "Lancamento_contaId_idx" ON "Lancamento"("contaId");

-- CreateIndex
CREATE INDEX "Lancamento_categoriaId_idx" ON "Lancamento"("categoriaId");

-- CreateIndex
CREATE INDEX "Lancamento_membroId_idx" ON "Lancamento"("membroId");

-- CreateIndex
CREATE INDEX "OrcamentoItem_ano_idx" ON "OrcamentoItem"("ano");

-- CreateIndex
CREATE UNIQUE INDEX "OrcamentoItem_ano_mes_categoriaId_key" ON "OrcamentoItem"("ano", "mes", "categoriaId");
