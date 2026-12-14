ALTER TYPE "UserRole" ADD VALUE 'team';

ALTER TABLE "Equipe" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "Equipe_userId_key" ON "Equipe"("userId");
ALTER TABLE "Equipe"
  ADD CONSTRAINT "Equipe_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
