-- Cidades de interesse para vaga híbrida ou presencial. Só acrescenta a coluna: o perfil que já existe recebe a lista inicial.
ALTER TABLE "Perfil" ADD COLUMN "cidadesDeInteresse" TEXT[] DEFAULT ARRAY['Curitiba', 'Canoinhas', 'Três Barras', 'Mafra', 'Porto União', 'União da Vitória']::TEXT[];
