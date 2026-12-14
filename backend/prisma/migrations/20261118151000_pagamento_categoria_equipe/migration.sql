CREATE TYPE "EquipeCategoriaPagamentoStatus" AS ENUM ('ISENTO', 'PENDENTE', 'PAGO');

ALTER TABLE "EquipeCategoria"
ADD COLUMN "valorInscricao" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "statusPagamento" "EquipeCategoriaPagamentoStatus" NOT NULL DEFAULT 'ISENTO';

ALTER TABLE "Pagamento"
ALTER COLUMN "inscricaoId" DROP NOT NULL;

CREATE TABLE "PagamentoEquipeCategoria" (
    "pagamentoId" TEXT NOT NULL,
    "equipeCategoriaId" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "PagamentoEquipeCategoria_pkey" PRIMARY KEY ("pagamentoId", "equipeCategoriaId")
);

CREATE INDEX "PagamentoEquipeCategoria_equipeCategoriaId_idx"
ON "PagamentoEquipeCategoria"("equipeCategoriaId");

ALTER TABLE "PagamentoEquipeCategoria"
ADD CONSTRAINT "PagamentoEquipeCategoria_pagamentoId_fkey"
FOREIGN KEY ("pagamentoId") REFERENCES "Pagamento"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PagamentoEquipeCategoria"
ADD CONSTRAINT "PagamentoEquipeCategoria_equipeCategoriaId_fkey"
FOREIGN KEY ("equipeCategoriaId") REFERENCES "EquipeCategoria"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
