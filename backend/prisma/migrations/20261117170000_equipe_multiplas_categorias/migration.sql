CREATE TABLE "EquipeCategoria" (
    "id" TEXT NOT NULL,
    "equipeId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "treinador" TEXT,
    "auxiliares" TEXT,
    "preparadorFisico" TEXT,
    CONSTRAINT "EquipeCategoria_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EquipeCategoriaAtleta" (
    "id" TEXT NOT NULL,
    "equipeCategoriaId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    CONSTRAINT "EquipeCategoriaAtleta_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EquipeCategoria_equipeId_categoriaId_key"
ON "EquipeCategoria"("equipeId", "categoriaId");

CREATE UNIQUE INDEX "EquipeCategoriaAtleta_equipeCategoriaId_atletaId_key"
ON "EquipeCategoriaAtleta"("equipeCategoriaId", "atletaId");

ALTER TABLE "EquipeCategoria"
ADD CONSTRAINT "EquipeCategoria_equipeId_fkey"
FOREIGN KEY ("equipeId") REFERENCES "Equipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EquipeCategoria"
ADD CONSTRAINT "EquipeCategoria_categoriaId_fkey"
FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EquipeCategoriaAtleta"
ADD CONSTRAINT "EquipeCategoriaAtleta_equipeCategoriaId_fkey"
FOREIGN KEY ("equipeCategoriaId") REFERENCES "EquipeCategoria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EquipeCategoriaAtleta"
ADD CONSTRAINT "EquipeCategoriaAtleta_atletaId_fkey"
FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "EquipeCategoria" ("id", "equipeId", "categoriaId", "treinador", "auxiliares", "preparadorFisico")
SELECT md5(random()::text || clock_timestamp()::text || equipe."id"),
       equipe."id",
       equipe."categoriaId",
       equipe."treinador",
       equipe."auxiliares",
       equipe."preparadorFisico"
FROM "Equipe" AS equipe
WHERE equipe."categoriaId" IS NOT NULL
ON CONFLICT ("equipeId", "categoriaId") DO NOTHING;

INSERT INTO "EquipeCategoriaAtleta" ("id", "equipeCategoriaId", "atletaId")
SELECT md5(random()::text || clock_timestamp()::text || equipeCategoria."id" || atleta."id"),
       equipeCategoria."id",
       atleta."id"
FROM "EquipeCategoria" AS equipeCategoria
JOIN "Atleta" AS atleta ON atleta."equipeId" = equipeCategoria."equipeId"
ON CONFLICT ("equipeCategoriaId", "atletaId") DO NOTHING;
