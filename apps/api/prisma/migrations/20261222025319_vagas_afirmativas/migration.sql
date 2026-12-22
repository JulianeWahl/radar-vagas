-- AlterTable
ALTER TABLE "Perfil" ADD COLUMN     "gruposAfirmativos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Vaga" ADD COLUMN     "afirmativaParaVoce" TEXT;
