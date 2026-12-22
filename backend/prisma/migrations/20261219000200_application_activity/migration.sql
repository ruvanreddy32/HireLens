BEGIN;

CREATE TABLE "ApplicationStageUpdate" (
    "id" SERIAL PRIMARY KEY,
    "applicationId" TEXT NOT NULL REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "previousStage" "ApplicationStatus" NOT NULL,
    "newStage" "ApplicationStatus" NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ApplicationStageUpdate_applicationId_changedAt_idx" ON "ApplicationStageUpdate"("applicationId", "changedAt");

-- Record the actual transition in the same transaction for recruiter, seeker and worker writes.
CREATE FUNCTION record_application_stage_update() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO "ApplicationStageUpdate" ("applicationId", "previousStage", "newStage", "changedAt")
    VALUES (NEW."id", OLD."status", NEW."status", clock_timestamp() AT TIME ZONE 'UTC');
    RETURN NEW;
END;
$$;

CREATE TRIGGER application_stage_changed AFTER UPDATE OF "status" ON "JobApplication"
FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status")
EXECUTE FUNCTION record_application_stage_update();

CREATE TABLE "ApplicationFollowUp" (
    "applicationId" TEXT PRIMARY KEY REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "dueOn" DATE NOT NULL
);

COMMIT;
