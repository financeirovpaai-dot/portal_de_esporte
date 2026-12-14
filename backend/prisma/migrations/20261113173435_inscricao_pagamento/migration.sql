-- AlterEnum
ALTER TYPE "PagamentoStatus" ADD VALUE 'EM_PROCESSAMENTO';

-- AlterTable
ALTER TABLE "Categoria" ADD COLUMN     "valorInscricao" DECIMAL(10,2) NOT NULL DEFAULT 0;
