-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'athlete', 'referee', 'staff');

-- CreateEnum
CREATE TYPE "Modalidade" AS ENUM ('futebol', 'futsal', 'corrida_5km', 'corrida_10km', 'beach_tennis', 'outros');

-- CreateEnum
CREATE TYPE "CompeticaoStatus" AS ENUM ('ACTIVE', 'CLOSED', 'DRAFT');

-- CreateEnum
CREATE TYPE "InscricaoStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELED');

-- CreateEnum
CREATE TYPE "PagamentoMetodo" AS ENUM ('PIX', 'CARTAO', 'BOLETO');

-- CreateEnum
CREATE TYPE "PagamentoStatus" AS ENUM ('PAGO', 'PENDENTE', 'CANCELADO');

-- CreateEnum
CREATE TYPE "JogoStatus" AS ENUM ('SCHEDULED', 'ONGOING', 'FINISHED');

-- CreateEnum
CREATE TYPE "EscalaResposta" AS ENUM ('ACEITO', 'RECUSADO', 'PENDENTE');

-- CreateEnum
CREATE TYPE "GolTipo" AS ENUM ('NORMAL', 'PENALTY', 'OWN');

-- CreateEnum
CREATE TYPE "CartaoTipo" AS ENUM ('AMARELO', 'VERMELHO');

-- CreateEnum
CREATE TYPE "EntidadeTipo" AS ENUM ('ATLETA', 'EQUIPE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atleta" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthDate" TIMESTAMP(3),
    "gender" TEXT,
    "documentPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Atleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Arbitro" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "certificationLevel" TEXT,
    "contact" TEXT,
    "available" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Arbitro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Administrador" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT,

    CONSTRAINT "Administrador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Competicao" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "modalidade" "Modalidade" NOT NULL,
    "dataInicio" TIMESTAMP(3),
    "dataFim" TIMESTAMP(3),
    "status" "CompeticaoStatus" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "Competicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" TEXT NOT NULL,
    "competicaoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "idadeMin" INTEGER,
    "idadeMax" INTEGER,
    "sexo" TEXT,
    "distancia" INTEGER,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipe" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "categoriaId" TEXT,
    "treinador" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Equipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inscricao" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "equipeId" TEXT,
    "categoriaId" TEXT NOT NULL,
    "status" "InscricaoStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inscricao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pagamento" (
    "id" TEXT NOT NULL,
    "inscricaoId" TEXT NOT NULL,
    "metodo" "PagamentoMetodo" NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "status" "PagamentoStatus" NOT NULL DEFAULT 'PENDENTE',
    "dataPagamento" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pagamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jogo" (
    "id" TEXT NOT NULL,
    "competicaoId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "equipeAId" TEXT,
    "equipeBId" TEXT,
    "dataHora" TIMESTAMP(3),
    "local" TEXT,
    "status" "JogoStatus" NOT NULL DEFAULT 'SCHEDULED',

    CONSTRAINT "Jogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Escala" (
    "id" TEXT NOT NULL,
    "jogoId" TEXT NOT NULL,
    "arbitroId" TEXT NOT NULL,
    "confirmado" BOOLEAN NOT NULL DEFAULT false,
    "resposta" "EscalaResposta" NOT NULL DEFAULT 'PENDENTE',

    CONSTRAINT "Escala_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sumula" (
    "id" TEXT NOT NULL,
    "jogoId" TEXT NOT NULL,
    "arbitroId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradoEm" TIMESTAMP(3),

    CONSTRAINT "Sumula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gol" (
    "id" TEXT NOT NULL,
    "sumulaId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "minuto" INTEGER NOT NULL,
    "tipo" "GolTipo" NOT NULL DEFAULT 'NORMAL',

    CONSTRAINT "Gol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cartao" (
    "id" TEXT NOT NULL,
    "sumulaId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "tipo" "CartaoTipo" NOT NULL,
    "minuto" INTEGER NOT NULL,

    CONSTRAINT "Cartao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Substituicao" (
    "id" TEXT NOT NULL,
    "sumulaId" TEXT NOT NULL,
    "atletaSaiuId" TEXT NOT NULL,
    "atletaEntraId" TEXT NOT NULL,
    "minuto" INTEGER NOT NULL,

    CONSTRAINT "Substituicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ocorrencia" (
    "id" TEXT NOT NULL,
    "sumulaId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "minuto" INTEGER,

    CONSTRAINT "Ocorrencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resultado" (
    "id" TEXT NOT NULL,
    "jogoId" TEXT NOT NULL,
    "placarA" INTEGER NOT NULL,
    "placarB" INTEGER NOT NULL,
    "dataFim" TIMESTAMP(3),

    CONSTRAINT "Resultado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Classificacao" (
    "id" TEXT NOT NULL,
    "competicaoId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "equipeId" TEXT,
    "atletaId" TEXT,
    "pontos" INTEGER NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "Classificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Artilharia" (
    "id" TEXT NOT NULL,
    "competicaoId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "gols" INTEGER NOT NULL,

    CONSTRAINT "Artilharia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RankingPlataforma" (
    "id" TEXT NOT NULL,
    "entidadeType" "EntidadeTipo" NOT NULL,
    "entidadeId" TEXT NOT NULL,
    "pontosTotal" INTEGER NOT NULL DEFAULT 0,
    "participacoes" INTEGER NOT NULL DEFAULT 0,
    "titulos" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RankingPlataforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Relatorio" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "parametros" JSONB,
    "geradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "caminhoArquivo" TEXT,

    CONSTRAINT "Relatorio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Atleta_userId_key" ON "Atleta"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Arbitro_userId_key" ON "Arbitro"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Administrador_userId_key" ON "Administrador"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Sumula_jogoId_key" ON "Sumula"("jogoId");

-- CreateIndex
CREATE UNIQUE INDEX "Resultado_jogoId_key" ON "Resultado"("jogoId");

-- CreateIndex
CREATE UNIQUE INDEX "Classificacao_competicaoId_categoriaId_posicao_key" ON "Classificacao"("competicaoId", "categoriaId", "posicao");

-- CreateIndex
CREATE UNIQUE INDEX "RankingPlataforma_entidadeType_entidadeId_key" ON "RankingPlataforma"("entidadeType", "entidadeId");

-- AddForeignKey
ALTER TABLE "Atleta" ADD CONSTRAINT "Atleta_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Arbitro" ADD CONSTRAINT "Arbitro_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Administrador" ADD CONSTRAINT "Administrador_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Categoria" ADD CONSTRAINT "Categoria_competicaoId_fkey" FOREIGN KEY ("competicaoId") REFERENCES "Competicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipe" ADD CONSTRAINT "Equipe_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inscricao" ADD CONSTRAINT "Inscricao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inscricao" ADD CONSTRAINT "Inscricao_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "Equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inscricao" ADD CONSTRAINT "Inscricao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pagamento" ADD CONSTRAINT "Pagamento_inscricaoId_fkey" FOREIGN KEY ("inscricaoId") REFERENCES "Inscricao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogo" ADD CONSTRAINT "Jogo_competicaoId_fkey" FOREIGN KEY ("competicaoId") REFERENCES "Competicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogo" ADD CONSTRAINT "Jogo_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogo" ADD CONSTRAINT "Jogo_equipeAId_fkey" FOREIGN KEY ("equipeAId") REFERENCES "Equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogo" ADD CONSTRAINT "Jogo_equipeBId_fkey" FOREIGN KEY ("equipeBId") REFERENCES "Equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Escala" ADD CONSTRAINT "Escala_jogoId_fkey" FOREIGN KEY ("jogoId") REFERENCES "Jogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Escala" ADD CONSTRAINT "Escala_arbitroId_fkey" FOREIGN KEY ("arbitroId") REFERENCES "Arbitro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sumula" ADD CONSTRAINT "Sumula_jogoId_fkey" FOREIGN KEY ("jogoId") REFERENCES "Jogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sumula" ADD CONSTRAINT "Sumula_arbitroId_fkey" FOREIGN KEY ("arbitroId") REFERENCES "Arbitro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gol" ADD CONSTRAINT "Gol_sumulaId_fkey" FOREIGN KEY ("sumulaId") REFERENCES "Sumula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gol" ADD CONSTRAINT "Gol_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartao" ADD CONSTRAINT "Cartao_sumulaId_fkey" FOREIGN KEY ("sumulaId") REFERENCES "Sumula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cartao" ADD CONSTRAINT "Cartao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Substituicao" ADD CONSTRAINT "Substituicao_sumulaId_fkey" FOREIGN KEY ("sumulaId") REFERENCES "Sumula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Substituicao" ADD CONSTRAINT "Substituicao_atletaSaiuId_fkey" FOREIGN KEY ("atletaSaiuId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Substituicao" ADD CONSTRAINT "Substituicao_atletaEntraId_fkey" FOREIGN KEY ("atletaEntraId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ocorrencia" ADD CONSTRAINT "Ocorrencia_sumulaId_fkey" FOREIGN KEY ("sumulaId") REFERENCES "Sumula"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resultado" ADD CONSTRAINT "Resultado_jogoId_fkey" FOREIGN KEY ("jogoId") REFERENCES "Jogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classificacao" ADD CONSTRAINT "Classificacao_competicaoId_fkey" FOREIGN KEY ("competicaoId") REFERENCES "Competicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classificacao" ADD CONSTRAINT "Classificacao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Artilharia" ADD CONSTRAINT "Artilharia_competicaoId_fkey" FOREIGN KEY ("competicaoId") REFERENCES "Competicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Artilharia" ADD CONSTRAINT "Artilharia_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
