ALTER TABLE "Job" ADD COLUMN "rankingConfig" JSONB NOT NULL DEFAULT '{"preset":"balanced"}';
