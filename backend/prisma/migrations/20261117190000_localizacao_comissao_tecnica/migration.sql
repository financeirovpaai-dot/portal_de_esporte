ALTER TABLE "Equipe"
ADD COLUMN "campoEndereco" TEXT,
ADD COLUMN "campoNumero" TEXT,
ADD COLUMN "campoComplemento" TEXT,
ADD COLUMN "campoLatitude" DOUBLE PRECISION,
ADD COLUMN "campoLongitude" DOUBLE PRECISION;

CREATE TABLE "MembroComissao" (
    "id" TEXT NOT NULL,
    "equipeId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT,
    "birthDate" TIMESTAMP(3),
    "endereco" TEXT,
    "numeroEndereco" TEXT,
    "telefone" TEXT,
    "foto" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MembroComissao_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EquipeCategoriaComissao" (
    "id" TEXT NOT NULL,
    "equipeCategoriaId" TEXT NOT NULL,
    "membroId" TEXT NOT NULL,
    "funcao" TEXT,
    CONSTRAINT "EquipeCategoriaComissao_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MembroComissao_equipeId_idx" ON "MembroComissao"("equipeId");
CREATE UNIQUE INDEX "EquipeCategoriaComissao_equipeCategoriaId_membroId_key"
ON "EquipeCategoriaComissao"("equipeCategoriaId", "membroId");

ALTER TABLE "MembroComissao"
ADD CONSTRAINT "MembroComissao_equipeId_fkey"
FOREIGN KEY ("equipeId") REFERENCES "Equipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EquipeCategoriaComissao"
ADD CONSTRAINT "EquipeCategoriaComissao_equipeCategoriaId_fkey"
FOREIGN KEY ("equipeCategoriaId") REFERENCES "EquipeCategoria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EquipeCategoriaComissao"
ADD CONSTRAINT "EquipeCategoriaComissao_membroId_fkey"
FOREIGN KEY ("membroId") REFERENCES "MembroComissao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

WITH profissionais AS (
    SELECT "id" AS "equipeCategoriaId", "equipeId", 'Treinador' AS "funcao", btrim("treinador") AS "nome"
    FROM "EquipeCategoria"
    WHERE NULLIF(btrim("treinador"), '') IS NOT NULL
    UNION ALL
    SELECT "id", "equipeId", 'Preparador físico', btrim("preparadorFisico")
    FROM "EquipeCategoria"
    WHERE NULLIF(btrim("preparadorFisico"), '') IS NOT NULL
    UNION ALL
    SELECT ec."id", ec."equipeId", 'Auxiliar técnico', btrim(auxiliar."nome")
    FROM "EquipeCategoria" ec
    CROSS JOIN LATERAL regexp_split_to_table(COALESCE(ec."auxiliares", ''), '[,;]') AS auxiliar("nome")
    WHERE NULLIF(btrim(auxiliar."nome"), '') IS NOT NULL
)
INSERT INTO "MembroComissao" ("id", "equipeId", "nome")
SELECT md5("equipeId" || ':' || lower("nome")), "equipeId", min("nome")
FROM profissionais
GROUP BY "equipeId", lower("nome");

WITH profissionais AS (
    SELECT "id" AS "equipeCategoriaId", "equipeId", 'Treinador' AS "funcao", btrim("treinador") AS "nome"
    FROM "EquipeCategoria"
    WHERE NULLIF(btrim("treinador"), '') IS NOT NULL
    UNION ALL
    SELECT "id", "equipeId", 'Preparador físico', btrim("preparadorFisico")
    FROM "EquipeCategoria"
    WHERE NULLIF(btrim("preparadorFisico"), '') IS NOT NULL
    UNION ALL
    SELECT ec."id", ec."equipeId", 'Auxiliar técnico', btrim(auxiliar."nome")
    FROM "EquipeCategoria" ec
    CROSS JOIN LATERAL regexp_split_to_table(COALESCE(ec."auxiliares", ''), '[,;]') AS auxiliar("nome")
    WHERE NULLIF(btrim(auxiliar."nome"), '') IS NOT NULL
)
INSERT INTO "EquipeCategoriaComissao" ("id", "equipeCategoriaId", "membroId", "funcao")
SELECT md5(p."equipeCategoriaId" || ':' || membro."id"), p."equipeCategoriaId", membro."id", p."funcao"
FROM profissionais p
JOIN "MembroComissao" membro
  ON membro."equipeId" = p."equipeId"
 AND lower(membro."nome") = lower(p."nome")
ON CONFLICT ("equipeCategoriaId", "membroId") DO NOTHING;
