-- CreateTable
CREATE TABLE "ApplicationPersonalNote" (
    "applicationId" TEXT NOT NULL,
    "noteText" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicationPersonalNote_pkey" PRIMARY KEY ("applicationId")
);

-- AddForeignKey
ALTER TABLE "ApplicationPersonalNote" ADD CONSTRAINT "ApplicationPersonalNote_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
