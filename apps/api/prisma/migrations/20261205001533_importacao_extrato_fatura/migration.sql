-- CreateTable
CREATE TABLE "Importacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "arquivoNome" TEXT NOT NULL,
    "hashArquivo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "contaId" TEXT,
    "cartaoId" TEXT,
    "periodoInicio" TEXT NOT NULL,
    "periodoFim" TEXT NOT NULL,
    "banco" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "fechamento" TEXT,
    "vencimento" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MapeamentoCsv" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assinaturaCabecalho" TEXT NOT NULL,
    "indiceData" INTEGER NOT NULL,
    "indiceDescricao" INTEGER NOT NULL,
    "indiceValor" INTEGER,
    "indiceDebito" INTEGER,
    "indiceCredito" INTEGER,
    "formatoData" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "RegraCategorizacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "padrao" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "prioridade" INTEGER NOT NULL DEFAULT 0,
    "origem" TEXT NOT NULL,
    "acertos" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "RegraCategorizacao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Importacao_hashArquivo_idx" ON "Importacao"("hashArquivo");

-- CreateIndex
CREATE INDEX "Importacao_contaId_idx" ON "Importacao"("contaId");

-- CreateIndex
CREATE INDEX "Importacao_cartaoId_idx" ON "Importacao"("cartaoId");

-- CreateIndex
CREATE UNIQUE INDEX "MapeamentoCsv_assinaturaCabecalho_key" ON "MapeamentoCsv"("assinaturaCabecalho");
