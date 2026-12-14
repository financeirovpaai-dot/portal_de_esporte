ALTER TABLE "Competicao" ADD COLUMN "foto" TEXT;

CREATE TABLE "ConfiguracaoPaginaInicial" (
    "id" TEXT NOT NULL DEFAULT 'principal',
    "conteudo" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracaoPaginaInicial_pkey" PRIMARY KEY ("id")
);
