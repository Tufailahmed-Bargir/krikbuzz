-- AlterTable
ALTER TABLE "Ball" ADD COLUMN     "notified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PushDevice" (
    "endpoint" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("endpoint")
);

-- CreateIndex
CREATE INDEX "Ball_matchId_wicket_notified_scheduledAt_idx" ON "Ball"("matchId", "wicket", "notified", "scheduledAt");

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
