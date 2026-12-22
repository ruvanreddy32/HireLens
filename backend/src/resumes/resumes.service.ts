import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { MAX_RESUMES } from '@hirelens/contracts';
import { PrismaService } from 'src/prisma/prisma.service';
import { StorageService } from 'src/storage/storage.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    @InjectQueue('resume-processing') private readonly resumeQueue: Queue,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async uploadResume(
    userId: string,
    file: Express.Multer.File,
    data?: {
      title?: string;
      targetRole?: string;
      isPrimary?: boolean;
    },
  ) {
    // 1. Fast pre-check before touching file storage
    const preCheckCount = await this.prisma.resume.count({ where: { userId } });
    if (preCheckCount >= MAX_RESUMES) {
      throw new BadRequestException(
        `Maximum limit of ${MAX_RESUMES} resumes reached. Please delete an older variant first.`,
      );
    }

    // 2. Save file to storage outside the DB lock
    const stored = await this.storage.saveFile(file.buffer, file.originalname);
    const title = data?.title?.trim() || file.originalname;

    let resume;
    try {
      resume = await this.prisma.$transaction(async (tx) => {
        // Lock the user row so concurrent uploads/primary changes serialize cleanly
        await tx.$queryRaw`
          SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
        `;

        const currentCount = await tx.resume.count({ where: { userId } });
        if (currentCount >= MAX_RESUMES) {
          throw new BadRequestException(
            `Maximum limit of ${MAX_RESUMES} resumes reached. Please delete an older variant first.`,
          );
        }

        const isFirst = currentCount === 0;
        const shouldBePrimary = isFirst || Boolean(data?.isPrimary);

        if (shouldBePrimary) {
          await tx.resume.updateMany({
            where: { userId },
            data: { isPrimary: false },
          });
        }

        return tx.resume.create({
          data: {
            userId,
            title,
            fileName: stored.fileName,
            fileUrl: stored.fileUrl,
            fileKey: stored.fileKey,
            fileSize: stored.fileSize,
            targetRole: data?.targetRole || null,
            isPrimary: shouldBePrimary,
            parseStatus: 'PROCESSING',
            parsedData: undefined,
          },
        });
      });
    } catch (err) {
      await this.storage.deleteFile(stored.fileKey).catch(() => null);
      throw err;
    }

    try {
      await this.resumeQueue.add('parse-resume', {
        resumeId: resume.id,
        fileKey: stored.fileKey,
        originalName: stored.fileName,
      });
    } catch (err) {
      await this.deleteResume(resume.id, userId);
      throw err;
    }

    this.logger.log(`Resume queued for parsing: ${resume.id}`);
    return resume;
  }

  //to get all resumes of a job seeker
  async getUserResumes(userId: string) {
    return this.prisma.resume.findMany({
      where: { userId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
  }


  async setPrimaryResume(resumeId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Lock the user row so concurrent primary switches cannot leave 0 or 2 primaries
      await tx.$queryRaw`
        SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
      `;

      const resume = await tx.resume.findUnique({
        where: { id: resumeId },
      });
      if (!resume) {
        throw new NotFoundException('Resume not found');
      }
      if (resume.userId !== userId) {
        throw new ForbiddenException('You do not have access to this resume');
      }

      await tx.resume.updateMany({
        where: { userId },
        data: { isPrimary: false },
      });

      return tx.resume.update({
        where: { id: resumeId },
        data: { isPrimary: true },
      });
    });
  }

  async deleteResume(resumeId: string, userId: string) {
  const { fileKey, keepPdf } = await this.prisma.$transaction(async (tx) => {
    // Lock User first (consistent lock order: User -> Resume) to avoid deadlocks with upload/setPrimary
    await tx.$queryRaw`
      SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
    `;
    await tx.$queryRaw`
      SELECT id FROM "Resume" WHERE id = ${resumeId} FOR UPDATE
    `;//lock this resume while checking whether this resume is being used in any application or not, if yes then we will not delete the pdf file from storage

    const resume = await tx.resume.findUnique({ where: { id: resumeId } });

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }
    if (resume.userId !== userId) {
      throw new ForbiddenException('You do not have access to this resume');
    }

    const applicationUsingPdf = await tx.jobApplication.findFirst({
      where: {
           parsedInfo: { path: ['fileKey'], equals: resume.fileKey },//condition when resume is deleted 
      },
      select: { id: true },
    });

    await tx.resume.delete({ where: { id: resumeId } });

    if (resume.isPrimary) {
      const remaining = await tx.resume.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      if (remaining) {
        await tx.resume.update({
          where: { id: remaining.id },
          data: { isPrimary: true },
        });
      }
    }

    return { fileKey: resume.fileKey, keepPdf: Boolean(applicationUsingPdf) };
  });

  if (fileKey && !keepPdf) {
    await this.storage.deleteFile(fileKey);
  }

  return { success: true, message: 'Resume deleted successfully' };
}

  // returns resume pdf
  async getResumeFile(resumeId: string, userId: string) {
    const resume = await this.prisma.resume.findUnique({
      where: { id: resumeId },
    });
    if (!resume) {
      throw new NotFoundException('Resume not found');
    }
    if (resume.userId !== userId) {
      throw new ForbiddenException('You do not have access to this resume');
    }

    if (!resume.fileKey) {
      throw new NotFoundException('Resume file not found in storage');
    }

    return this.storage.getFileStream(resume.fileKey);
  }
}
