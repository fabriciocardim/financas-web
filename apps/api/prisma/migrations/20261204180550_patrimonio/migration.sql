-- CreateTable
CREATE TABLE "Ativo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tipo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "titularId" TEXT NOT NULL,
    "valorAquisicaoCentavos" INTEGER NOT NULL,
    "dataAquisicao" DATETIME NOT NULL,
    "arquivado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Ativo_titularId_fkey" FOREIGN KEY ("titularId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AvaliacaoAtivo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ativoId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    CONSTRAINT "AvaliacaoAtivo_ativoId_fkey" FOREIGN KEY ("ativoId") REFERENCES "Ativo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SaldoMensalConfirmado" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contaId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "saldoCentavos" INTEGER NOT NULL,
    CONSTRAINT "SaldoMensalConfirmado_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "Conta" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContaConferida" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contaId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    CONSTRAINT "ContaConferida_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "Conta" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AvaliacaoAtivo_ativoId_competencia_key" ON "AvaliacaoAtivo"("ativoId", "competencia");

-- CreateIndex
CREATE UNIQUE INDEX "SaldoMensalConfirmado_contaId_competencia_key" ON "SaldoMensalConfirmado"("contaId", "competencia");

-- CreateIndex
CREATE UNIQUE INDEX "ContaConferida_contaId_competencia_key" ON "ContaConferida"("contaId", "competencia");
