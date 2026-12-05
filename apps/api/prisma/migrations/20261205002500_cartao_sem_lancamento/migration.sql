-- CreateTable
CREATE TABLE "CartaoSemLancamento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cartaoId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    CONSTRAINT "CartaoSemLancamento_cartaoId_fkey" FOREIGN KEY ("cartaoId") REFERENCES "Cartao" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "CartaoSemLancamento_cartaoId_competencia_key" ON "CartaoSemLancamento"("cartaoId", "competencia");

-- CreateIndex
CREATE INDEX "CartaoSemLancamento_competencia_idx" ON "CartaoSemLancamento"("competencia");
