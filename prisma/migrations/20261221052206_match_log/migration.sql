-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL,
    "epoch" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seq" INTEGER NOT NULL DEFAULT 0,
    "state" JSONB NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ball" (
    "matchId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cycle" INTEGER NOT NULL,
    "innings" INTEGER NOT NULL,
    "over" INTEGER NOT NULL,
    "runs" INTEGER NOT NULL,
    "legal" BOOLEAN NOT NULL,
    "wicket" BOOLEAN NOT NULL,
    "event" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "Ball_pkey" PRIMARY KEY ("matchId","seq")
);

-- CreateIndex
CREATE INDEX "Ball_matchId_publishedAt_seq_idx" ON "Ball"("matchId", "publishedAt", "seq");

-- CreateIndex
CREATE INDEX "Ball_matchId_cycle_innings_over_idx" ON "Ball"("matchId", "cycle", "innings", "over");

-- CreateIndex
CREATE UNIQUE INDEX "Ball_matchId_scheduledAt_key" ON "Ball"("matchId", "scheduledAt");

-- AddForeignKey
ALTER TABLE "Ball" ADD CONSTRAINT "Ball_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
