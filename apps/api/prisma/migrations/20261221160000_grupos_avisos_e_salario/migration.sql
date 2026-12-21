-- CreateEnum
CREATE TYPE "GrupoHabilidade" AS ENUM ('principal', 'complementar', 'basica');

-- Habilidade: "principal" (sim ou não) vira um grupo, sem perder o que já estava gravado.
ALTER TABLE "Habilidade" ADD COLUMN "grupo" "GrupoHabilidade" NOT NULL DEFAULT 'complementar',
ADD COLUMN "foco" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Habilidade" SET "grupo" = 'principal' WHERE "principal";
ALTER TABLE "Habilidade" DROP COLUMN "principal", ALTER COLUMN "grupo" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Perfil" ADD COLUMN "cidadesProximas" TEXT[],
ADD COLUMN "cursoConcluido" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Vaga" ADD COLUMN "avisos" TEXT[],
ADD COLUMN "salario" TEXT,
ADD COLUMN "pais" TEXT;
