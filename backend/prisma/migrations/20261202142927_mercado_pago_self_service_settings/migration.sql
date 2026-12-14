-- CreateTable
CREATE TABLE "ConfiguracaoMercadoPago" (
    "id" TEXT NOT NULL DEFAULT 'principal',
    "accessTokenCiphertext" TEXT,
    "webhookSecretCiphertext" TEXT,
    "appUrl" TEXT,
    "webhookUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracaoMercadoPago_pkey" PRIMARY KEY ("id")
);
