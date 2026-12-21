-- AlterTable
ALTER TABLE "Ball" ADD COLUMN     "inningsEnded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "summaryRetry" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "summaryText" TEXT;

-- CreateIndex
CREATE INDEX "Ball_matchId_inningsEnded_seq_idx" ON "Ball"("matchId", "inningsEnded", "seq");
