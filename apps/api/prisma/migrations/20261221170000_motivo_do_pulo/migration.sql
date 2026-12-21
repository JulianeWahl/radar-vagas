-- DropIndex
DROP INDEX "Vaga_nota_idx";

-- AlterTable
ALTER TABLE "Vaga" ADD COLUMN "motivoPulo" TEXT;

-- CreateIndex
CREATE INDEX "Vaga_situacao_nota_idx" ON "Vaga"("situacao", "nota");
