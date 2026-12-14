-- DropForeignKey
ALTER TABLE "Pagamento" DROP CONSTRAINT "Pagamento_inscricaoId_fkey";

-- AddForeignKey
ALTER TABLE "Pagamento" ADD CONSTRAINT "Pagamento_inscricaoId_fkey" FOREIGN KEY ("inscricaoId") REFERENCES "Inscricao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
