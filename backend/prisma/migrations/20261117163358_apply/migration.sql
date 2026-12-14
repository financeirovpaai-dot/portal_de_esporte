-- DropForeignKey
ALTER TABLE "Sumula" DROP CONSTRAINT "Sumula_arbitroId_fkey";

-- AddForeignKey
ALTER TABLE "Sumula" ADD CONSTRAINT "Sumula_arbitroId_fkey" FOREIGN KEY ("arbitroId") REFERENCES "Arbitro"("id") ON DELETE SET NULL ON UPDATE CASCADE;
