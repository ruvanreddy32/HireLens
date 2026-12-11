import {
  InjectQueue,
  OnWorkerEvent,
  Processor,
  WorkerHost,
} from '@nestjs/bullmq';
import { Logger, UnprocessableEntityException } from '@nestjs/common';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { MlService } from 'src/ml/ml.service';
import type { CandidateScoreResponse } from 'src/ml/ml.types';
import { applicationResumeSchema } from 'src/ml/ml.types';
import { PrismaService } from 'src/prisma/prisma.service';
import { StorageService } from 'src/storage/storage.service';
import { ApplicationStatus } from '@prisma/client';
import type { Prisma } from '@prisma/client';

@Processor('resume-processing',{concurrency:5})
export class ResumeProcessor extends WorkerHost {
  private readonly logger = new Logger(ResumeProcessor.name);

  constructor(
    @InjectQueue('resume-processing-dlq') private readonly dlqQueue: Queue,
    private readonly prisma: PrismaService,
    private readonly ml: MlService,
    private readonly storage: StorageService,
  ) {
    super();
  }

  private async streamToBuffer(fileKey: string): Promise<Buffer> {
    const fileStream = await this.storage.getFileStream(fileKey);
    const chunks: Buffer[] = [];
    for await (const chunk of fileStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async process(job: Job<any>): Promise<any> {
    try {
      if (job.name === 'score-application') {
        return await this.processApplication(job);
      }
      if (job.name === 'parse-resume') {
        return await this.processResume(job);
      }
      throw new UnrecoverableError(`Unknown job name: ${job.name}`);
    } catch (error) {
      if (error instanceof UnprocessableEntityException) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }

  /**
   * Pipeline 1: Standalone Resume Parsing (Resume Manager upload)
   */
  private async processResume(
    job: Job<{ resumeId: string; fileKey: string; originalName: string }>,
  ) {
    const { resumeId, fileKey, originalName } = job.data;
    this.logger.log(
      `Processing resume parse job ${job.id} for resume ${resumeId} (Attempt ${job.attemptsMade + 1})`,
    );

    const buffer = await this.streamToBuffer(fileKey);

    const parsedData: Prisma.JsonObject = await this.ml.parseResume(buffer, originalName);

    // If candidate already has verified GitHub telemetry, attach to new resume
    const resumeRecord = await this.prisma.resume.findUnique({
      where: { id: resumeId },
      select: { parseStatus: true, user: { select: { githubProfile: true } } },
    });
    if (resumeRecord?.parseStatus !== 'PROCESSING') {
      this.logger.warn(`Skipping parse for resume ${resumeId} outside PROCESSING`);
      return { skipped: true };
    }
    if (resumeRecord?.user?.githubProfile) {
      parsedData.github_telemetry = resumeRecord.user.githubProfile;
    }

    const result = await this.prisma.resume.updateMany({
      where: { id: resumeId, parseStatus: 'PROCESSING' },
      data: {
        parsedData,
        parseStatus: 'COMPLETED',
      },
    });
    if (!result.count) {
      return { skipped: true };
    }

    this.logger.log(`Successfully parsed resume ${resumeId}`);
    return { success: true };
  }

  /**
   * Pipeline 2: Job Application Scoring (Apply flow)
   */
  private async processApplication(
    job: Job<{
      applicationId: string;
      jobId: string;
      applicantId: string;
      resumeId?: string | null;
      fileKey: string;
      fileName: string;
    }>,
  ) {
    const { applicationId, jobId, resumeId, fileKey, fileName } = job.data;
    this.logger.log(
      `Evaluating application ${applicationId} for job ${jobId} (Attempt ${job.attemptsMade + 1})`,
    );

    const [application, jobRecord] = await Promise.all([
      this.prisma.jobApplication.findUnique({
        where: { id: applicationId },
        include: { applicant: { select: { githubProfile: true } } },
      }),
      this.prisma.job.findUnique({ where: { id: jobId } }),
    ]);

    if (!application) {
      throw new Error(`Application ${applicationId} not found`);
    }
    if (!jobRecord) {
      throw new Error(`Job ${jobId} not found`);
    }
    if (application.status !== ApplicationStatus.PROCESSING) {
      this.logger.warn(
        `Skipping application ${applicationId}: status is already ${application.status}`,
      );
      return { skipped: true };
    }

    const githubProfile = application.applicant?.githubProfile ?? null;
    const jdProfile = this.ml.jobToJdProfile(jobRecord);
    let parsedCandidate: Prisma.JsonObject | null = null;
    let evaluation: CandidateScoreResponse | null = null;

    // 1. If resume is already parsed, score-only (fast)
    if (resumeId) {
      const resume = await this.prisma.resume.findUnique({
        where: { id: resumeId },
      });
      if (
        resume?.parseStatus === 'COMPLETED' &&
        resume?.parsedData &&
        typeof resume.parsedData === 'object' &&
        !Array.isArray(resume.parsedData) &&
        Object.keys(resume.parsedData).length > 0 &&
        resume.parsedData.status !== 'error'
      ) {
        parsedCandidate = { ...resume.parsedData, github_telemetry: githubProfile };
        try {
          evaluation = await this.ml.scoreCandidate(parsedCandidate, jdProfile);
        } catch (err) {
          if (!(err instanceof UnprocessableEntityException)) {
            throw err;
          }
          this.logger.warn(
            `Score-only call failed: ${err.message}. Retrying with full parse.`,
          );
        }
      }
    }

    // 2. If not yet evaluated, stream file & parse and score
    if (!evaluation || !parsedCandidate) {
      const buffer = await this.streamToBuffer(fileKey);

      parsedCandidate = await this.ml.parseResume(buffer, fileName);
      parsedCandidate.github_telemetry = githubProfile;
      evaluation = await this.ml.scoreCandidate(parsedCandidate, jdProfile);

      // Backfill resume parsed data if linked
      if (resumeId) {
        await this.prisma.resume
          .update({
            where: { id: resumeId },
            data: {
              parsedData: parsedCandidate,
              parseStatus: 'COMPLETED',
            },
          })
          .catch((e) =>
            this.logger.warn(`Failed to backfill resume: ${e.message}`),
          );
      }
    }

    // 3. Extract 4-pillar scores
    const {
      skills: skillsScore,
      experience: experienceScore,
      projects: projectScore,
      proof_of_work: proofOfWorkScore,
    } = evaluation.pillar_scores;

    const parsedSnapshot = applicationResumeSchema.parse(parsedCandidate);

    // 4. Update application status to APPLIED with scores
    // used updatemany just because , if used update we will have to handle the retry using try catch and updatmany error handling is done by count
    const result=await this.prisma.jobApplication.updateMany({
      where: { id: applicationId,status:ApplicationStatus.PROCESSING },
      data: {
        status: ApplicationStatus.APPLIED,
        skillsScore,
        experienceScore,
        projectScore,
        proofOfWorkScore,
        parsedInfo: {
          fileKey,
          fileName,
          ...parsedSnapshot,
          github_telemetry: githubProfile,
          evaluation,
        },
      },
    });
    if(result.count===0){
      this.logger.warn(
        `Application ${applicationId} changed status during processing; score update skipped`,
      );
      return { skipped: true };
    }

    this.logger.log(
      `Application ${applicationId} successfully scored and transitioned to APPLIED`,
    );
    return { success: true };
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<any> | undefined, error: Error) {
    if (!job) return;

    const maxAttempts = job.opts.attempts ?? 1;
    if (job.attemptsMade >= maxAttempts || error.name === 'UnrecoverableError') {
      this.logger.error(
        `Job ${job.id} (${job.name}) failed permanently after ${job.attemptsMade} attempt(s)`,
      );

      // Route failed job to DLQ
      try {
        await this.dlqQueue.add(
          'dlq-letter-resume',
          {
            originalJobId: job.id,
            jobName: job.name,
            jobData: job.data,
            failedReason: error.message,
            stackTrace: error.stack,
            failedAt: new Date().toISOString(),
          },
          { removeOnComplete: true, removeOnFail: false },
        );
      } catch (dlqErr: any) {
        this.logger.error(`Failed to push job ${job.id} to DLQ: ${dlqErr.message}`);
      }

      // Handle fallback database updates depending on job type
      if (job.name === 'score-application') {
        try {
          const existingApp = await this.prisma.jobApplication.findUnique({
            where: { id: job.data.applicationId },
            select: { parsedInfo: true, status: true },
          });
          if (existingApp && existingApp.status === ApplicationStatus.PROCESSING) {
            const prevInfo = (existingApp.parsedInfo as Record<string, any>) || {};
            await this.prisma.jobApplication.updateMany({
              where: {
                id: job.data.applicationId,
                status: ApplicationStatus.PROCESSING,
              },
              data: {
                status: ApplicationStatus.APPLIED,
                parsedInfo: {
                  ...prevInfo,
                  scoringError: error.message,
                  failedAt: new Date().toISOString(),
                },
              },
            });
          }
        } catch (e: any) {
          this.logger.warn(
            `Failed to update application fallback status: ${e.message}`,
          );
        }
      } else {
        await this.prisma.resume
          .updateMany({
            where: { id: job.data.resumeId, parseStatus: 'PROCESSING' },
            data: {
              parseStatus: 'FAILED',
              parsedData: {
                parseError: error.message,
                failedAt: new Date().toISOString(),
                attemptsMade: job.attemptsMade,
              },
            },
          })
          .catch((e) =>
            this.logger.warn(`Failed to update resume status: ${e.message}`),
          );
      }
    } else {
      this.logger.warn(
        `Job ${job.id} (${job.name}) failed attempt ${job.attemptsMade}/${maxAttempts}: ${error.message}. Scheduling retry...`,
      );
    }
  }
}
