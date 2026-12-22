-- CreateTable
CREATE TABLE "RespostaSalva" (
    "id" SERIAL NOT NULL,
    "pergunta" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "atualizadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RespostaSalva_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RespostaSalva_pergunta_key" ON "RespostaSalva"("pergunta");
