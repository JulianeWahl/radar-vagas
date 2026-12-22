-- CreateTable
CREATE TABLE "OrigemVaga" (
    "id" SERIAL NOT NULL,
    "vagaId" INTEGER NOT NULL,
    "fonte" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "vistaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrigemVaga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailLido" (
    "id" SERIAL NOT NULL,
    "gmailId" TEXT NOT NULL,
    "fonte" TEXT,
    "remetente" TEXT NOT NULL,
    "assunto" TEXT NOT NULL,
    "recebidoEm" TIMESTAMPTZ(3) NOT NULL,
    "reconhecido" BOOLEAN NOT NULL,
    "vagas" INTEGER NOT NULL,
    "lidoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrigemVaga_vagaId_fonte_key" ON "OrigemVaga"("vagaId", "fonte");

-- CreateIndex
CREATE UNIQUE INDEX "EmailLido_gmailId_key" ON "EmailLido"("gmailId");

-- CreateIndex
CREATE INDEX "EmailLido_reconhecido_recebidoEm_idx" ON "EmailLido"("reconhecido", "recebidoEm");

-- AddForeignKey
ALTER TABLE "OrigemVaga" ADD CONSTRAINT "OrigemVaga_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "Vaga"("id") ON DELETE CASCADE ON UPDATE CASCADE;
