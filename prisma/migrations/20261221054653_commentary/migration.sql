-- AlterTable
ALTER TABLE "Ball" ADD COLUMN     "commentary" TEXT,
ADD COLUMN     "retryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "Ball_matchId_retryAt_idx" ON "Ball"("matchId", "retryAt");
