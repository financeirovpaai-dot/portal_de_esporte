ALTER TYPE "PagamentoMetodo" ADD VALUE 'MERCADO_PAGO';

ALTER TABLE "Pagamento"
ADD COLUMN "gatewayPreferenceId" TEXT,
ADD COLUMN "gatewayPaymentId" TEXT,
ADD COLUMN "checkoutUrl" TEXT;

CREATE UNIQUE INDEX "Pagamento_gatewayPreferenceId_key"
ON "Pagamento"("gatewayPreferenceId");
