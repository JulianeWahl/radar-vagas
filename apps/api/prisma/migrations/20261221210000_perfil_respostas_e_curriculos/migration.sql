-- CreateEnum
CREATE TYPE "TipoExperiencia" AS ENUM ('emprego', 'projeto_independente', 'projeto_pessoal', 'curso');

-- CreateEnum
CREATE TYPE "IdiomaTexto" AS ENUM ('pt', 'en');

-- CreateEnum
CREATE TYPE "FormatoCurriculo" AS ENUM ('pdf', 'docx');

-- AlterTable
ALTER TABLE "Perfil" ADD COLUMN     "apresentacaoEn" TEXT,
ADD COLUMN     "apresentacaoPt" TEXT,
ADD COLUMN     "cidade" TEXT,
ADD COLUMN     "disponibilidadeEn" TEXT,
ADD COLUMN     "disponibilidadePt" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "github" TEXT,
ADD COLUMN     "linkedin" TEXT,
ADD COLUMN     "modeloTrabalhoEn" TEXT,
ADD COLUMN     "modeloTrabalhoPt" TEXT,
ADD COLUMN     "portfolio" TEXT,
ADD COLUMN     "pretensaoEn" TEXT,
ADD COLUMN     "pretensaoPt" TEXT,
ADD COLUMN     "telefone" TEXT;

-- CreateTable
CREATE TABLE "Experiencia" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoExperiencia" NOT NULL,
    "nome" TEXT NOT NULL,
    "papelPt" TEXT,
    "papelEn" TEXT,
    "inicio" TEXT,
    "fim" TEXT,
    "descricaoPt" TEXT,
    "descricaoEn" TEXT,
    "perfilId" INTEGER NOT NULL,

    CONSTRAINT "Experiencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RespostaEditada" (
    "vagaId" INTEGER NOT NULL,
    "idioma" "IdiomaTexto" NOT NULL,
    "pergunta" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "editadaEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RespostaEditada_pkey" PRIMARY KEY ("vagaId","idioma","pergunta")
);

-- CreateTable
CREATE TABLE "Curriculo" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "idioma" "IdiomaTexto" NOT NULL,
    "formato" "FormatoCurriculo" NOT NULL,
    "arquivo" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "enviadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Curriculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ExperienciaToHabilidade" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ExperienciaToHabilidade_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Curriculo_arquivo_key" ON "Curriculo"("arquivo");

-- CreateIndex
CREATE UNIQUE INDEX "Curriculo_hash_key" ON "Curriculo"("hash");

-- CreateIndex
CREATE INDEX "_ExperienciaToHabilidade_B_index" ON "_ExperienciaToHabilidade"("B");

-- AddForeignKey
ALTER TABLE "Experiencia" ADD CONSTRAINT "Experiencia_perfilId_fkey" FOREIGN KEY ("perfilId") REFERENCES "Perfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RespostaEditada" ADD CONSTRAINT "RespostaEditada_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "Vaga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ExperienciaToHabilidade" ADD CONSTRAINT "_ExperienciaToHabilidade_A_fkey" FOREIGN KEY ("A") REFERENCES "Experiencia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ExperienciaToHabilidade" ADD CONSTRAINT "_ExperienciaToHabilidade_B_fkey" FOREIGN KEY ("B") REFERENCES "Habilidade"("id") ON DELETE CASCADE ON UPDATE CASCADE;
