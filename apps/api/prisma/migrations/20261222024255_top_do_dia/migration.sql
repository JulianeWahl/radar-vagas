-- CreateTable
CREATE TABLE "TopDoDia" (
    "dia" DATE NOT NULL,
    "tamanho" INTEGER NOT NULL,

    CONSTRAINT "TopDoDia_pkey" PRIMARY KEY ("dia")
);

-- CreateTable
CREATE TABLE "ItemDoTop" (
    "dia" DATE NOT NULL,
    "vagaId" INTEGER NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "ItemDoTop_pkey" PRIMARY KEY ("dia","vagaId")
);

-- AddForeignKey
ALTER TABLE "ItemDoTop" ADD CONSTRAINT "ItemDoTop_dia_fkey" FOREIGN KEY ("dia") REFERENCES "TopDoDia"("dia") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemDoTop" ADD CONSTRAINT "ItemDoTop_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "Vaga"("id") ON DELETE CASCADE ON UPDATE CASCADE;
