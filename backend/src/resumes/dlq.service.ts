import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class DlqService {
  private readonly logger = new Logger(DlqService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('resume-processing-dlq') private readonly dlqQueue: Queue,
    @InjectQueue('resume-processing') private readonly processingQueue: Queue,
  ) {}

  async getDlqJobs(page = 1, limit = 20) {
    const start = (page - 1) * limit;
    const end = start + limit - 1;
    const jobs = await this.dlqQueue.getJobs(['waiting'], start, end);
    return {
      page,
      limit,
      total: await this.dlqQueue.count(),
      jobs: jobs.map((j) => ({
        id: j.id,
        name: j.name,
        data: j.data,
        timestamp: j.timestamp,
      })),
    };
  }

  async getDlqStats() {
    const [waiting, failed, completed, total] = await Promise.all([
      this.dlqQueue.getWaitingCount(),
      this.dlqQueue.getFailedCount(),
      this.dlqQueue.getCompletedCount(),
      this.dlqQueue.count(),
    ]);
    return {
      queueName: 'resume-processing-dlq',
      totalDeadJobs: total,
      breakdown: { waiting, failed, completed },
    };
  }
  async retryJob(dlqJobId: string) {
    const dlqJob = await this.dlqQueue.getJob(dlqJobId);
    if (!dlqJob) {
      throw new NotFoundException(`DLQ job ${dlqJobId} not found`);
    }
    const { jobName, jobData } = dlqJob.data ?? {};
    if (!jobData || !jobName) {
      throw new BadRequestException(`DLQ job ${dlqJobId} is missing job details`);
    }

    const replayId = `replay-${encodeURIComponent(dlqJobId)}`;
    let newJob = await this.processingQueue.getJob(replayId);
    if (!newJob) {
      const rollback = await this.prepareReplay(jobName, jobData);
      try {
        newJob = await this.processingQueue.add(jobName, jobData, { jobId: replayId });
      } catch (queueError) {
        // The queue can accept the job even if the acknowledgement is lost.
        newJob = await this.processingQueue.getJob(replayId).catch(() => undefined);
        if (!newJob) {
          await rollback();
          throw queueError;
        }
      }
    }

    await dlqJob.remove();
    this.logger.log(`Retried DLQ job ${dlqJobId} (${jobName}) -> ${newJob.id}`);
    return {
      jobName,
      newJobId: newJob.id,
    };
  }

  private async prepareReplay(
    jobName: string,
    jobData: { resumeId?: string; applicationId?: string },
  ): Promise<() => Promise<void>> {
    if (jobName === 'parse-resume' && jobData.resumeId) {
      const id = jobData.resumeId;
      const result = await this.prisma.resume.updateMany({
        // Lowercase was written by an earlier replay that never enqueued the job.
        where: { id, parseStatus: { in: ['FAILED', 'processing'] } },
        data: { parseStatus: 'PROCESSING' },
      });
      if (!result.count) {
        throw new ConflictException('Only failed résumé parses can be replayed');
      }
      return async () => {
        await this.prisma.resume.updateMany({
          where: { id, parseStatus: 'PROCESSING' },
          data: { parseStatus: 'FAILED' },
        });
      };
    }
    if (jobName === 'score-application' && jobData.applicationId) {
      const id = jobData.applicationId;
      const application = await this.prisma.jobApplication.findUnique({
        where: { id },
        select: { status: true, updatedAt: true, parsedInfo: true },
      });
      const info = application?.parsedInfo;
      if (
        application?.status !== ApplicationStatus.APPLIED ||
        !info || typeof info !== 'object' || Array.isArray(info) ||
        typeof info.scoringError !== 'string'
      ) {
        throw new ConflictException('Only failed application evaluations can be replayed');
      }
      const result = await this.prisma.jobApplication.updateMany({
        where: { id, status: ApplicationStatus.APPLIED, updatedAt: application.updatedAt },
        data: { status: ApplicationStatus.PROCESSING },
      });
      if (!result.count) {
        throw new ConflictException('Application changed before replay');
      }
      return async () => {
        await this.prisma.jobApplication.updateMany({
          where: { id, status: ApplicationStatus.PROCESSING },
          data: { status: ApplicationStatus.APPLIED },
        });
      };
    }
    throw new BadRequestException('DLQ job has an unsupported name or missing record ID');
  }

  async retryAll() {
    const jobs = await this.dlqQueue.getJobs(['waiting']);
    const results: Array<{
      id?: string;
      status: string;
      newJobId?: string;
      error?: string;
    }> = [];
    for (const job of jobs) {
      try {
        const res = await this.retryJob(job.id!);
        results.push({
          id: job.id,
          status: 'REPLAYED',
          newJobId: res.newJobId,
        });
      } catch (err) {
        results.push({ id: job.id, status: 'FAILED', error: err.message });
      }
    }
    return {
      total: jobs.length,
      replayedCount: results.filter((r) => r.status === 'REPLAYED').length,
      results,
    };
  }

  async dismissJob(dlqJobId: string) {
    const dlqJob = await this.dlqQueue.getJob(dlqJobId);
    if (!dlqJob) {
      throw new NotFoundException(`Dead-letter job ${dlqJobId} not found`);
    }
    await dlqJob.remove();
    return { success: true, message: `Job ${dlqJobId} permanently discarded` };
  }
}
