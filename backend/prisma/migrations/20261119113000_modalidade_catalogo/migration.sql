CREATE TABLE "ModalidadeEsportiva" (
    "chave" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "icone" TEXT NOT NULL DEFAULT '🏆',
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ModalidadeEsportiva_pkey" PRIMARY KEY ("chave")
);

INSERT INTO "ModalidadeEsportiva" ("chave", "nome", "icone") VALUES
    ('futebol', 'Futebol', '⚽'),
    ('futsal', 'Futsal', '🥅'),
    ('corrida_5km', 'Corrida 5 km', '🏃'),
    ('corrida_10km', 'Corrida 10 km', '🏃'),
    ('beach_tennis', 'Tênis de praia', '🎾'),
    ('outros', 'Outros eventos', '🏆');

ALTER TABLE "Competicao"
    ALTER COLUMN "modalidade" TYPE TEXT USING "modalidade"::TEXT;

ALTER TABLE "Competicao"
    ADD CONSTRAINT "Competicao_modalidade_fkey"
    FOREIGN KEY ("modalidade") REFERENCES "ModalidadeEsportiva"("chave")
    ON DELETE RESTRICT ON UPDATE CASCADE;

DROP TYPE "Modalidade";
