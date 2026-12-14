-- DropForeignKey
ALTER TABLE "Atleta" DROP CONSTRAINT "Atleta_userId_fkey";

-- AlterTable
ALTER TABLE "Atleta" ADD COLUMN     "equipeId" TEXT,
ADD COLUMN     "numeroCamisa" INTEGER,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Sumula" ADD COLUMN     "observacoes" TEXT;

-- AddForeignKey
ALTER TABLE "Atleta" ADD CONSTRAINT "Atleta_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Atleta" ADD CONSTRAINT "Atleta_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "Equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;
