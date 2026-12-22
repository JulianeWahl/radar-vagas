-- CreateTable
CREATE TABLE "GrupoTelegram" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "escolhido" BOOLEAN NOT NULL DEFAULT false,
    "ultimaMensagemId" INTEGER,
    "lidoEm" TIMESTAMPTZ(3),
    "mensagensLidas" INTEGER NOT NULL DEFAULT 0,
    "vagasEncontradas" INTEGER NOT NULL DEFAULT 0,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrupoTelegram_pkey" PRIMARY KEY ("id")
);
