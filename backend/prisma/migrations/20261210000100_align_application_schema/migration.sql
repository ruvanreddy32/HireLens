ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ADMIN';
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'PROCESSING' AFTER 'APPLIED';
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'INTERVIEWING' AFTER 'REVIEWING';
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'WITHDRAWN';

DO $$
BEGIN
  CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "refreshToken" TEXT,
  ADD COLUMN IF NOT EXISTS "githubProfile" JSONB;

ALTER TABLE "Job"
  ALTER COLUMN "description" DROP NOT NULL,
  ALTER COLUMN "description" SET DEFAULT '',
  ALTER COLUMN "location" SET DEFAULT '',
  ALTER COLUMN "workMode" SET DEFAULT 'HYBRID',
  ALTER COLUMN "employmentType" SET DEFAULT 'FULL_TIME',
  ALTER COLUMN "requiredSkills" SET DEFAULT ARRAY[]::TEXT[],
  ALTER COLUMN "preferredSkills" SET DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "status" "JobStatus";

UPDATE "Job"
SET "status" = CASE WHEN "isActive" THEN 'ACTIVE'::"JobStatus" ELSE 'PAUSED'::"JobStatus" END
WHERE "status" IS NULL;
UPDATE "Job" SET "requiredSkills" = ARRAY[]::TEXT[] WHERE "requiredSkills" IS NULL;
UPDATE "Job" SET "preferredSkills" = ARRAY[]::TEXT[] WHERE "preferredSkills" IS NULL;
ALTER TABLE "Job"
  ALTER COLUMN "status" SET DEFAULT 'ACTIVE',
  ALTER COLUMN "status" SET NOT NULL;

CREATE TABLE IF NOT EXISTS "Resume" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "fileKey" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL DEFAULT 0,
  "targetRole" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "parseStatus" TEXT NOT NULL DEFAULT 'PROCESSING',
  "parsedData" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Resume_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Resume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "JobApplication"
  ADD COLUMN IF NOT EXISTS "resumeId" TEXT,
  ADD COLUMN IF NOT EXISTS "resumeUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "resumeFileName" TEXT;

DO $$
BEGIN
  ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_resumeId_fkey"
    FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Preserve legacy knockout evidence before removing its obsolete columns.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = '"JobApplication"'::regclass
      AND attname = 'isKnockedOut' AND NOT attisdropped)
    AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = '"JobApplication"'::regclass
      AND attname = 'knockedOutReasons' AND NOT attisdropped) THEN
    UPDATE "JobApplication"
    SET "parsedInfo" = CASE
      WHEN "parsedInfo" IS NULL THEN '{}'::jsonb
      WHEN jsonb_typeof("parsedInfo") = 'object' THEN "parsedInfo"
      ELSE jsonb_build_object('legacyParsedInfo', "parsedInfo")
    END || jsonb_build_object('legacyKnockout', jsonb_build_object(
      'isKnockedOut', "isKnockedOut", 'reasons', "knockedOutReasons"
    ))
    WHERE "isKnockedOut" OR cardinality("knockedOutReasons") > 0;
  END IF;
END $$;
ALTER TABLE "JobApplication"
  DROP COLUMN IF EXISTS "isKnockedOut",
  DROP COLUMN IF EXISTS "knockedOutReasons";

CREATE TABLE IF NOT EXISTS "ApplicationNote" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "authorName" TEXT NOT NULL,
  "noteText" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ApplicationNote_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ApplicationNote_applicationId_fkey" FOREIGN KEY ("applicationId")
    REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ApplicationNote_authorId_fkey" FOREIGN KEY ("authorId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Job_recruiterId_status_idx" ON "Job"("recruiterId", "status");
CREATE INDEX IF NOT EXISTS "Job_status_isActive_createdAt_idx" ON "Job"("status", "isActive", "createdAt");
CREATE INDEX IF NOT EXISTS "JobApplication_applicantId_idx" ON "JobApplication"("applicantId");
CREATE INDEX IF NOT EXISTS "JobApplication_jobId_status_idx" ON "JobApplication"("jobId", "status");
CREATE INDEX IF NOT EXISTS "Resume_userId_idx" ON "Resume"("userId");
CREATE INDEX IF NOT EXISTS "ApplicationNote_applicationId_idx" ON "ApplicationNote"("applicationId");
CREATE INDEX IF NOT EXISTS "ApplicationNote_authorId_idx" ON "ApplicationNote"("authorId");
