-- CreateEnum
CREATE TYPE "NivelIdioma" AS ENUM ('basico', 'intermediario', 'avancado', 'fluente', 'nativo');

-- AlterEnum
ALTER TYPE "Nivel" ADD VALUE 'inicial';

-- AlterTable
ALTER TABLE "Vaga" ADD COLUMN     "descarte" TEXT,
ADD COLUMN     "motivos" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "nota" INTEGER;

-- CreateTable
CREATE TABLE "Perfil" (
    "id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "anosExperiencia" INTEGER,

    CONSTRAINT "Perfil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Habilidade" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "sinonimos" TEXT[],
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "perfilId" INTEGER NOT NULL,

    CONSTRAINT "Habilidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Idioma" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "nivel" "NivelIdioma" NOT NULL,
    "perfilId" INTEGER NOT NULL,

    CONSTRAINT "Idioma_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Habilidade_perfilId_nome_key" ON "Habilidade"("perfilId", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "Idioma_perfilId_nome_key" ON "Idioma"("perfilId", "nome");

-- CreateIndex
CREATE INDEX "Vaga_nota_idx" ON "Vaga"("nota");

-- AddForeignKey
ALTER TABLE "Habilidade" ADD CONSTRAINT "Habilidade_perfilId_fkey" FOREIGN KEY ("perfilId") REFERENCES "Perfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Idioma" ADD CONSTRAINT "Idioma_perfilId_fkey" FOREIGN KEY ("perfilId") REFERENCES "Perfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;
