CREATE TABLE "CanalDiscord" (
    "id" TEXT NOT NULL,
    "nome" TEXT,
    "ultimaMensagemId" TEXT,
    "lidoEm" TIMESTAMPTZ(3),
    "mensagensLidas" INTEGER NOT NULL DEFAULT 0,
    "vagasEncontradas" INTEGER NOT NULL DEFAULT 0,
    "mensagens30Dias" INTEGER,
    "ultimaMensagemEm" TIMESTAMPTZ(3),
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CanalDiscord_pkey" PRIMARY KEY ("id")
);
