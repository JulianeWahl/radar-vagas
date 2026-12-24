-- Vaga de pleno em que dá para passar: etiqueta, filtro da fila e limite de 3 por dia no Top 10.
ALTER TABLE "Vaga" ADD COLUMN "plenoPossivel" BOOLEAN NOT NULL DEFAULT false;
