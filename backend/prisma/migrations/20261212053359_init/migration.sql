-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'TIMED_OUT', 'CONFIRMED', 'FAILED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'TIMED_OUT', 'CONFIRMED', 'FAILED');

-- CreateTable
CREATE TABLE "Referral" (
    "id" TEXT NOT NULL,
    "patientReference" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL DEFAULT 'demo-clinic',
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryAttempt" (
    "id" TEXT NOT NULL,
    "referralId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "partnerResponse" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "DeliveryAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerReceipt" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "referralId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Referral_partnerId_id_key" ON "Referral"("partnerId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryAttempt_referralId_attemptNumber_key" ON "DeliveryAttempt"("referralId", "attemptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerReceipt_partnerId_idempotencyKey_key" ON "PartnerReceipt"("partnerId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerReceipt_partnerId_referralId_key" ON "PartnerReceipt"("partnerId", "referralId");

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerReceipt" ADD CONSTRAINT "PartnerReceipt_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;
