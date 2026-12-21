-- CreateEnum
CREATE TYPE "StatusCandidatura" AS ENUM ('autorizada', 'enviada', 'respondeu', 'teste', 'entrevista', 'oferta', 'recusada');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('mudanca_status', 'cobranca');

-- CreateTable
CREATE TABLE "Candidatura" (
    "id" SERIAL NOT NULL,
    "vagaId" INTEGER NOT NULL,
    "curriculoId" INTEGER NOT NULL,
    "empresa" TEXT,
    "cargo" TEXT NOT NULL,
    "status" "StatusCandidatura" NOT NULL DEFAULT 'autorizada',
    "copiaVaga" JSONB NOT NULL,
    "copiaRespostas" JSONB NOT NULL,
    "anotacoes" TEXT NOT NULL DEFAULT '',
    "autorizadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviadaEm" TIMESTAMPTZ(3),
    "ultimoEventoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Candidatura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoCandidatura" (
    "id" SERIAL NOT NULL,
    "candidaturaId" INTEGER NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "deStatus" "StatusCandidatura",
    "paraStatus" "StatusCandidatura",
    "observacao" TEXT,
    "ocorridoEm" TIMESTAMPTZ(3) NOT NULL,
    "registradoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoCandidatura_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Candidatura_vagaId_key" ON "Candidatura"("vagaId");

-- CreateIndex
CREATE INDEX "Candidatura_status_ultimoEventoEm_idx" ON "Candidatura"("status", "ultimoEventoEm");

-- CreateIndex
CREATE INDEX "EventoCandidatura_candidaturaId_ocorridoEm_idx" ON "EventoCandidatura"("candidaturaId", "ocorridoEm");

-- AddForeignKey
ALTER TABLE "Candidatura" ADD CONSTRAINT "Candidatura_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "Vaga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candidatura" ADD CONSTRAINT "Candidatura_curriculoId_fkey" FOREIGN KEY ("curriculoId") REFERENCES "Curriculo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoCandidatura" ADD CONSTRAINT "EventoCandidatura_candidaturaId_fkey" FOREIGN KEY ("candidaturaId") REFERENCES "Candidatura"("id") ON DELETE CASCADE ON UPDATE CASCADE;
