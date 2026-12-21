-- CreateEnum
CREATE TYPE "Nivel" AS ENUM ('estagio', 'trainee', 'junior', 'pleno', 'senior', 'especialista');

-- CreateEnum
CREATE TYPE "Modelo" AS ENUM ('remoto', 'hibrido', 'presencial');

-- CreateEnum
CREATE TYPE "Situacao" AS ENUM ('nova', 'pulada', 'autorizada');

-- CreateEnum
CREATE TYPE "ResultadoColeta" AS ENUM ('sucesso', 'falha');

-- CreateTable
CREATE TABLE "Vaga" (
    "id" SERIAL NOT NULL,
    "fonte" TEXT NOT NULL,
    "idExterno" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "empresa" TEXT,
    "local" TEXT,
    "modelo" "Modelo",
    "niveis" "Nivel"[],
    "tags" TEXT[],
    "descricao" TEXT NOT NULL,
    "publicadaEm" TIMESTAMPTZ(3),
    "vistaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "situacao" "Situacao" NOT NULL DEFAULT 'nova',

    CONSTRAINT "Vaga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Coleta" (
    "id" SERIAL NOT NULL,
    "fonte" TEXT NOT NULL,
    "iniciadaEm" TIMESTAMPTZ(3) NOT NULL,
    "terminadaEm" TIMESTAMPTZ(3) NOT NULL,
    "resultado" "ResultadoColeta" NOT NULL,
    "novas" INTEGER NOT NULL DEFAULT 0,
    "atualizadas" INTEGER NOT NULL DEFAULT 0,
    "semMudanca" INTEGER NOT NULL DEFAULT 0,
    "erro" TEXT,

    CONSTRAINT "Coleta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Vaga_url_idx" ON "Vaga"("url");

-- CreateIndex
CREATE UNIQUE INDEX "Vaga_fonte_idExterno_key" ON "Vaga"("fonte", "idExterno");

-- CreateIndex
CREATE INDEX "Coleta_fonte_iniciadaEm_idx" ON "Coleta"("fonte", "iniciadaEm");
