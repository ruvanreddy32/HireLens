ALTER TABLE "JobApplication"
ADD COLUMN "idempotencyFingerprint" TEXT,
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "JobApplication_applicantId_idempotencyKey_key"
ON "JobApplication"("applicantId", "idempotencyKey");
