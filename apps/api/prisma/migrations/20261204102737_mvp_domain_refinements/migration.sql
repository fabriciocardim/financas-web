/*
  Warnings:

  - You are about to drop the column `parcelaAtual` on the `Lancamento` table. All the data in the column will be lost.
  - You are about to drop the column `transferenciaParId` on the `Lancamento` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Conta" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "instituicao" TEXT,
    "tipo" TEXT NOT NULL,
    "titularId" TEXT NOT NULL,
    "liquidezUsoImediato" BOOLEAN NOT NULL DEFAULT true,
    "saldoInicialCentavos" INTEGER NOT NULL DEFAULT 0,
    "saldoInicialData" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "apareceNoPatrimonio" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Conta_titularId_fkey" FOREIGN KEY ("titularId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Conta" ("ativa", "createdAt", "id", "instituicao", "liquidezUsoImediato", "nome", "saldoInicialCentavos", "saldoInicialData", "tipo", "titularId", "updatedAt") SELECT "ativa", "createdAt", "id", "instituicao", "liquidezUsoImediato", "nome", "saldoInicialCentavos", "saldoInicialData", "tipo", "titularId", "updatedAt" FROM "Conta";
DROP TABLE "Conta";
ALTER TABLE "new_Conta" RENAME TO "Conta";
CREATE TABLE "new_Lancamento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "data" DATETIME NOT NULL,
    "competencia" TEXT NOT NULL,
    "descricaoOriginal" TEXT,
    "descricao" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "categoriaId" TEXT,
    "contaId" TEXT,
    "cartaoId" TEXT,
    "membroId" TEXT NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'MANUAL',
    "importacaoId" TEXT,
    "hashDedup" TEXT,
    "parcelaNumero" INTEGER,
    "parcelaTotal" INTEGER,
    "grupoParcelamentoId" TEXT,
    "estornoDeId" TEXT,
    "observacao" TEXT,
    "transferenciaId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Lancamento_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lancamento_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "Conta" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lancamento_cartaoId_fkey" FOREIGN KEY ("cartaoId") REFERENCES "Cartao" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lancamento_membroId_fkey" FOREIGN KEY ("membroId") REFERENCES "Membro" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Lancamento" ("categoriaId", "competencia", "contaId", "createdAt", "data", "descricao", "descricaoOriginal", "estornoDeId", "grupoParcelamentoId", "hashDedup", "id", "importacaoId", "membroId", "observacao", "origem", "parcelaTotal", "tipo", "updatedAt", "valorCentavos") SELECT "categoriaId", "competencia", "contaId", "createdAt", "data", "descricao", "descricaoOriginal", "estornoDeId", "grupoParcelamentoId", "hashDedup", "id", "importacaoId", "membroId", "observacao", "origem", "parcelaTotal", "tipo", "updatedAt", "valorCentavos" FROM "Lancamento";
DROP TABLE "Lancamento";
ALTER TABLE "new_Lancamento" RENAME TO "Lancamento";
CREATE INDEX "Lancamento_competencia_idx" ON "Lancamento"("competencia");
CREATE INDEX "Lancamento_contaId_idx" ON "Lancamento"("contaId");
CREATE INDEX "Lancamento_cartaoId_idx" ON "Lancamento"("cartaoId");
CREATE INDEX "Lancamento_categoriaId_idx" ON "Lancamento"("categoriaId");
CREATE INDEX "Lancamento_membroId_idx" ON "Lancamento"("membroId");
CREATE INDEX "Lancamento_transferenciaId_idx" ON "Lancamento"("transferenciaId");
CREATE INDEX "Lancamento_grupoParcelamentoId_idx" ON "Lancamento"("grupoParcelamentoId");
CREATE TABLE "new_OrcamentoItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "sobrescrito" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "OrcamentoItem_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_OrcamentoItem" ("ano", "categoriaId", "id", "mes", "valorCentavos") SELECT "ano", "categoriaId", "id", "mes", "valorCentavos" FROM "OrcamentoItem";
DROP TABLE "OrcamentoItem";
ALTER TABLE "new_OrcamentoItem" RENAME TO "OrcamentoItem";
CREATE INDEX "OrcamentoItem_ano_idx" ON "OrcamentoItem"("ano");
CREATE UNIQUE INDEX "OrcamentoItem_ano_mes_categoriaId_key" ON "OrcamentoItem"("ano", "mes", "categoriaId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
