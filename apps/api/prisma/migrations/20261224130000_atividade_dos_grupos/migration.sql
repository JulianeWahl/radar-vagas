-- AlterTable
ALTER TABLE "GrupoTelegram" ADD COLUMN     "mensagens30Dias" INTEGER,
ADD COLUMN     "ultimaMensagemEm" TIMESTAMPTZ(3);
