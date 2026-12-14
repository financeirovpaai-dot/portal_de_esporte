ALTER TABLE "User"
  ADD COLUMN "activationTokenHash" TEXT,
  ADD COLUMN "activationExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_activationTokenHash_key" ON "User"("activationTokenHash");
