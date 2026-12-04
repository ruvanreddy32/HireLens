import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { StorageService } from 'src/storage/storage.service';
import { createJobInput } from './schema/create-job.schema';
import { updateJobInput } from './schema/update-job.schema';
import 'multer';
import { ApplicationStatus } from '@prisma/client';
import { ALLOWED_STATUS_TRANSITIONS } from './schema/application-status.schema';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    @InjectQueue('resume-processing') private readonly resumeQueue: Queue,
  ) {}

  async createJob(recruiterId: string, data: createJobInput) {
    const status =
      data.status ?? (data.isActive === false ? 'PAUSED' : 'ACTIVE');
    const isActive = status === 'ACTIVE';

    return this.prisma.job.create({
      data: {
        recruiterId,
        title: data.title,
        description: data.description ?? '',
        location: data.location ?? '',
        workMode: data.workMode ?? 'HYBRID',
        employmentType: data.employmentType ?? 'FULL_TIME',
        minExperience: data.minExperience ?? 0,
        maxExperience: data.maxExperience,
        education: data.education,
        requiredSkills: data.requiredSkills ?? [],
        preferredSkills: data.preferredSkills ?? [],
        minSalary: data.minSalary,
        maxSalary: data.maxSalary,
        status,
        isActive,
      },
    });
  }

  async getRecruiterJobs(recruiterId: string) {
    return this.prisma.job.findMany({
      where: {
        recruiterId,
      },
      include: {
        _count: {
          select: {
            applications: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getActiveJobs() {
    return this.prisma.job.findMany({
      where: {
        status: 'ACTIVE',
        isActive: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getJob(
    jobId: string,
    user: {
      userId: string;
      role: string;
    },
  ) {
    const job = await this.prisma.job.findUnique({
      where: {
        id: jobId,
      },
    });
    if (!job) {
      throw new NotFoundException('job not found');
    }
    if (user.role === 'JOB_SEEKER') {
      if (job.status === 'DRAFT') {
        throw new NotFoundException('job not found');
      }
      return job;
    }
    if (user.role === 'RECRUITER') {
      if (job.recruiterId !== user.userId) {
        throw new ForbiddenException('You do not have access to this job');
      }

      return job;
    }

    throw new ForbiddenException(
      'You do not have permission to access this job',
    );
  }

  async updateJob(jobId: string, recruiterId: string, data: updateJobInput) {
    const job = await this.prisma.job.findUnique({
      where: {
        id: jobId,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException(
        'You do not have permission to update this job',
      );
    }

    const minExperience = data.minExperience ?? job.minExperience;
    const maxExperience = data.maxExperience ?? job.maxExperience;

    if (
      maxExperience !== null &&
      maxExperience !== undefined &&
      maxExperience < minExperience
    ) {
      throw new BadRequestException(
        'Maximum experience cannot be less than minimum experience',
      );
    }

    const minSalary = data.minSalary ?? job.minSalary;
    const maxSalary = data.maxSalary ?? job.maxSalary;

    if (
      minSalary !== null &&
      minSalary !== undefined &&
      maxSalary !== null &&
      maxSalary !== undefined &&
      maxSalary < minSalary
    ) {
      throw new BadRequestException(
        'Maximum salary cannot be less than minimum salary',
      );
    }

    const updateData: any = { ...data };

    if (data.status !== undefined) {
      updateData.status = data.status;
      updateData.isActive = data.status === 'ACTIVE';
    } else if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
      if (data.isActive) {
        updateData.status = 'ACTIVE';
      } else {
        updateData.status = job.status === 'DRAFT' ? 'DRAFT' : 'PAUSED';
      }
    }

    return this.prisma.job.update({
      where: {
        id: jobId,
      },
      data: updateData,
    });
  }

  async deleteJob(jobId: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({
      where: {
        id: jobId,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException(
        'You do not have permission to delete this job',
      );
    }

    return this.prisma.job.delete({
      where: {
        id: jobId,
      },
    });
  }

  //can apply either with resume file or with resumeId i.e already loaded resumes
  async applyToJob(
    jobId: string,
    applicantId: string,
    file?: Express.Multer.File,
    resumeId?: string,
  ) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job || job.status === 'DRAFT') {
      throw new NotFoundException('Job not found');
    }
    if (job.status === 'CLOSED') {
      throw new BadRequestException(
        'This job is closed and no longer accepting applications',
      );
    }
    if (job.status === 'PAUSED' || !job.isActive) {
      throw new BadRequestException(
        'Applications for this job are currently paused',
      );
    }

    const existingApplication = await this.prisma.jobApplication.findFirst({
      where: { jobId, applicantId },
    });
    if (existingApplication) {
      throw new BadRequestException('You have already applied for this job');
    }

    let targetResumeId: string | null = null;
    let resumeUrl: string | null = null;
    let resumeFileName: string | null = null;
    let targetFileKey: string | null = null;

    if (resumeId) {
      const resume = await this.prisma.resume.findUnique({
        where: { id: resumeId },
      });
      if (!resume) {
        throw new NotFoundException('Resume not found');
      }
      if (resume.userId !== applicantId) {
        throw new ForbiddenException(
          'You do not have permission to use this resume',
        );
      }

      targetResumeId = resume.id;
      resumeUrl = resume.fileUrl;
      resumeFileName = resume.fileName;
      targetFileKey = resume.fileKey;
    } else if (file) {
      const stored = await this.storage.saveFile(
        file.buffer,
        file.originalname,
      );
      resumeUrl = stored.fileUrl;
      resumeFileName = stored.fileName;
      targetFileKey = stored.fileKey;
    } else {
      throw new BadRequestException(
        'Either a resume file or resumeId is required',
      );
    }

    // 1. Create application record immediately with status PROCESSING
    const application = await this.prisma.jobApplication.create({
      data: {
        jobId,
        applicantId,
        resumeId: targetResumeId,
        resumeUrl,
        resumeFileName,
        status: ApplicationStatus.PROCESSING,
        skillsScore: 0,
        experienceScore: 0,
        projectScore: 0,
        proofOfWorkScore: 0,
        isKnockedOut: false,
        knockedOutReasons: [],
        parsedInfo: {
          fileKey: targetFileKey,
          fileName: resumeFileName,
        },
      },
    });

    // 2. Queue background evaluation via BullMQ
    try {
      await this.resumeQueue.add('score-application', {
        applicationId: application.id,
        jobId,
        applicantId,
        resumeId: targetResumeId,
        fileKey: targetFileKey,
        fileName: resumeFileName,
      });
    } catch (err) {
      await this.prisma.jobApplication
        .delete({ where: { id: application.id } })
        .catch(() => null);
      // Only delete the file if it was a fresh upload (not an existing saved Resume)
      if (!targetResumeId && targetFileKey) {
        await this.storage.deleteFile(targetFileKey).catch(() => null);
      }
      throw err;
    }

    this.logger.log(
      `Application ${application.id} queued for background evaluation`,
    );
    return application;
  }

  /**
   * Withdraw an application (Job Seeker)
   */
  async withdrawApplication(
    applicationId: string,
    applicantId: string,
    reason?: string,
  ) {
    const application = await this.prisma.jobApplication.findUnique({
      where: { id: applicationId },
      include: { job: true },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.applicantId !== applicantId) {
      throw new ForbiddenException(
        'You do not have permission to withdraw this application',
      );
    }

    if (application.status === 'WITHDRAWN') {
      throw new BadRequestException('Application is already withdrawn');
    }

    if (application.status === 'REJECTED') {
      throw new BadRequestException(
        'Cannot withdraw an application that has already been closed',
      );
    }

    const currentParsed = (application.parsedInfo as Record<string, any>) || {};

    return this.prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        status: ApplicationStatus.WITHDRAWN,
        parsedInfo: {
          ...currentParsed,
          withdrawalReason: reason || 'Voluntarily withdrawn by applicant',
          withdrawnAt: new Date().toISOString(),
        },
      },
    });
  }

  /**
   * Get all applications for a job (Recruiter view with notes)
   */
  async getJobApplications(jobId: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Forbidden to access this resource');
    }

    return this.prisma.jobApplication.findMany({
      where: { jobId },
      include: {
        applicant: {
          select: {
            id: true,
            name: true,
            email: true,
            githubProfile: true,
          },
        },
        notes: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get application by ID (Recruiter view)
   */
  async getApplicationById(
    recruiterId: string,
    jobId: string,
    applicationId: string,
  ) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Do not have access');
    }

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
      },
      include: {
        applicant: {
          select: {
            id: true,
            name: true,
            email: true,
            githubProfile: true,
          },
        },
        resume: true,
        notes: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    return application;
  }

  // Read the original PDF recorded for this application.
  async getApplicationResume(
    jobId: string,
    applicationId: string,
    recruiterId: string,
  ) {
    const application = await this.getApplicationById(
      recruiterId,
      jobId,
      applicationId,
    );

    const parsedInfo = application.parsedInfo as { fileKey?: unknown } | null;
    const storedApplicationKey = parsedInfo?.fileKey;
    const fileKey =
      application.resume?.fileKey ||
      (typeof storedApplicationKey === 'string' ? storedApplicationKey : null);

    if (!fileKey) {
      throw new NotFoundException('Resume document file not found on storage');
    }

    return this.storage.getFileStream(fileKey);
  }

  async changeStatus(
    jobId: string,
    applicationId: string,
    status: ApplicationStatus,
    recruiterId: string,
  ) {
      const application = await this.prisma.jobApplication.findFirst({
        where: {
          id: applicationId,
          jobId,
          job: { recruiterId },
        },
        select: { id: true,status:true },
      });
      if (!application) {
        throw new NotFoundException('Application not found or unauthorized');
      }
      if (application.status === ApplicationStatus.WITHDRAWN) {
        throw new BadRequestException(
          'Cannot update status of a withdrawn application',
        );
      }
      if (application.status === ApplicationStatus.PROCESSING) {
        throw new BadRequestException(
          'Application is still being scored. Please wait a moment.',
        );
      }
      if (application.status === ApplicationStatus.REJECTED) {
        throw new BadRequestException(
          'Cannot change status of a rejected application',
        );
      }
      if (application.status === status) {
        return application;
      }

      const allowedNext = ALLOWED_STATUS_TRANSITIONS[application.status] ?? [];
      if (!allowedNext.includes(status)) {
        throw new BadRequestException(
          `Cannot move application from ${application.status} to ${status}. Only forward stages or Reject are allowed.`,
        );
      }

    return this.prisma.jobApplication.update({
      where: { id: applicationId },
      data: { status },
    });
  }

  async addCandidateNote(
    jobId: string,
    applicationId: string,
    recruiterId: string,
    noteText: string,
  ) {
    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
        job: { recruiterId },
      },
      select: { id: true },
    });
    if (!application) {
      throw new NotFoundException('Application not found or unauthorized');
    }
    const recruiter = await this.prisma.user.findUnique({
      where: { id: recruiterId },
      select: { name: true },
    });

    return this.prisma.applicationNote.create({
      data: {
        applicationId,
        authorId: recruiterId,
        authorName: recruiter?.name || 'Recruiter',
        noteText,
      },
    });
  }

  async getCandidateNotes(
    jobId: string,
    applicationId: string,
    recruiterId: string,
  ) {
    const application=  await this.getApplicationById(recruiterId, jobId, applicationId);
    return application.notes;
  }


  async deleteCandidateNote(
    jobId: string,
    applicationId: string,
    noteId: string,
    recruiterId: string,
  ) {
    const note = await this.prisma.applicationNote.findUnique({
      where: { id: noteId },
    });
    if (!note || note.applicationId!=applicationId) {
      throw new NotFoundException('Note not found');
    }
    if (note.authorId !== recruiterId) {
      throw new ForbiddenException('You can only delete your own notes');
    }

    return this.prisma.applicationNote.delete({ where: { id: noteId } });
  }

  async getMyApplications(applicantId: string) {
    return this.prisma.jobApplication.findMany({
      where: {
        applicantId,
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            location: true,
            workMode: true,
            employmentType: true,
            isActive: true,
            recruiter: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
