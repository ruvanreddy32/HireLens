import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { StorageService } from 'src/storage/storage.service';
import {
  ALLOWED_STATUS_TRANSITIONS,
  readRankingConfig,
  type createJobInput,
  type updateJobInput,
} from '@hirelens/contracts';
import 'multer';
import { ApplicationStatus, type Prisma, type Resume } from '@prisma/client';
import { MlService } from 'src/ml/ml.service';
import { type RankingInput } from '../ml/ml.types';
import { orderApplications, rankingInput } from './ranking';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly mlService: MlService,
    @InjectQueue('resume-processing') private readonly resumeQueue: Queue,
  ) {}

  async createJob(recruiterId: string, data: createJobInput) {
    const minExperience = data.minExperience ?? 0;
    if (data.maxExperience !== undefined && data.maxExperience < minExperience) {
      throw new BadRequestException('Maximum experience cannot be less than minimum experience');
    }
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
        minExperience,
        maxExperience: data.maxExperience,
        education: data.education,
        requiredSkills: data.requiredSkills ?? [],
        preferredSkills: data.preferredSkills ?? [],
        rankingConfig: data.rankingConfig,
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

  private async getCompletedUserResumes(userId?: string) {
    if (!userId) return [];
    return this.prisma.resume.findMany({
      where: {
        userId,
        parseStatus: 'COMPLETED',
      },
      select: {
        id: true,
        title: true,
        targetRole: true,
        isPrimary: true,
        parseStatus: true,
        parsedData: true,
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
  }

  private async evaluateJobRelevanceWithMl(
    job: {
      title: string;
      requiredSkills?: string[];
      preferredSkills?: string[];
      minExperience?: number;
      maxExperience?: number | null;
      rankingConfig?: unknown;
    },
    completedResumes: Array<{
      id: string;
      title: string;
      isPrimary: boolean;
      parsedData: unknown;
    }>,
  ) {
    const requiredSkills = Array.isArray(job.requiredSkills) ? job.requiredSkills : [];
    const fallback = {
      tier: 'UNRATED' as const,
      label: null as 'Highly Relevant' | 'Relevant' | null,
      matchedSkills: [] as string[],
      missingSkills: requiredSkills,
      matchedCount: 0,
      totalRequired: requiredSkills.length,
      meetsExperience: false,
      bestResumeId: null as string | null,
      perResume: [] as Array<{
        resumeId: string;
        resumeTitle: string;
        isPrimary: boolean;
        tier: 'HIGHLY_RELEVANT' | 'RELEVANT' | 'LOW';
        label: 'Highly Relevant' | 'Relevant' | null;
        matchedSkills: string[];
        missingSkills: string[];
        matchedCount: number;
        totalRequired: number;
        meetsExperience: boolean;
        isBestFit: boolean;
        _score: number;
      }>,
      _rankScore: -1,
    };

    if (!completedResumes.length) {
      return fallback;
    }

    const jdProfile = this.mlService.jobToJdProfile(job);
    const minExpMonths = Math.max(0, Number(job.minExperience ?? 0)) * 12;

    const scoredResumes = await Promise.all(
      completedResumes.map(async (resume) => {
        try {
          const evaluation = await this.mlService.scoreCandidate(
            resume.parsedData,
            jdProfile,
          );
          if (evaluation.evaluation_status === 'provisional') {
            return null;
          }
          const score = evaluation.match_score;
          const { matched_required: matchedSkills, missing_required: missingSkills } =
            evaluation.pillar_details.skills.audit;
          const candidateMonths = Number(
            (resume.parsedData as Record<string, any>)?.total_experience_months ?? 0,
          );
          const meetsExperience = minExpMonths === 0 || candidateMonths >= minExpMonths;

          let tier: 'HIGHLY_RELEVANT' | 'RELEVANT' | 'LOW' = 'LOW';
          let label: 'Highly Relevant' | 'Relevant' | null = null;
          if (meetsExperience && score >= 70) {
            tier = 'HIGHLY_RELEVANT';
            label = 'Highly Relevant';
          } else if (score >= 45) {
            tier = 'RELEVANT';
            label = 'Relevant';
          }

          return {
            resumeId: resume.id,
            resumeTitle: resume.title || 'Resume',
            isPrimary: Boolean(resume.isPrimary),
            tier,
            label,
            matchedSkills,
            missingSkills,
            matchedCount: matchedSkills.length,
            totalRequired: matchedSkills.length + missingSkills.length,
            meetsExperience,
            isBestFit: false,
            _score: score,
          };
        } catch (err: any) {
          this.logger.warn(
            `ML relevance check skipped for resume ${resume.id}: ${err.message}`,
          );
          return null;
        }
      }),
    );

    const valid = scoredResumes.filter((item): item is NonNullable<typeof item> => item !== null);
    if (valid.length === 0) {
      return fallback;
    }

    valid.sort((a, b) => {
      if (b._score !== a._score) return b._score - a._score;
      if (b.isPrimary !== a.isPrimary) return b.isPrimary ? 1 : -1;
      return 0;
    });

    const best = valid[0];
    if (best.tier !== 'LOW') {
      best.isBestFit = true;
    }

    return {
      tier: best.tier,
      label: best.label,
      matchedSkills: best.matchedSkills,
      missingSkills: best.missingSkills,
      matchedCount: best.matchedCount,
      totalRequired: best.totalRequired,
      meetsExperience: best.meetsExperience,
      bestResumeId: best.resumeId,
      perResume: valid.map(({ _score, ...rest }) => rest),
      _rankScore: best._score,
    };
  }

  async getActiveJobs(userId?: string) {
    const [jobs, completedResumes] = await Promise.all([
      this.prisma.job.findMany({
        where: {
          status: 'ACTIVE',
          isActive: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.getCompletedUserResumes(userId),
    ]);

    const primaryResume = completedResumes.find((r) => r.isPrimary);
    const primaryOnly = primaryResume ? [primaryResume] : [];

    const enriched = await Promise.all(
      jobs.map(async (job) => ({
        ...job,
        relevance: await this.evaluateJobRelevanceWithMl(job, primaryOnly),
      })),
    );

    if (primaryOnly.length > 0) {
      const tierWeight = { HIGHLY_RELEVANT: 3, RELEVANT: 2, LOW: 1, UNRATED: 0 };
      enriched.sort((a, b) => {
        const tierDiff = tierWeight[b.relevance.tier] - tierWeight[a.relevance.tier];
        if (tierDiff !== 0) return tierDiff;
        const scoreDiff = b.relevance._rankScore - a.relevance._rankScore;
        if (scoreDiff !== 0) return scoreDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return enriched.map(({ relevance: { _rankScore, ...publicRel }, ...job }) => ({
      ...job,
      relevance: publicRel,
    }));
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
      const completedResumes = await this.getCompletedUserResumes(user.userId);
      const { _rankScore, ...publicRel } = await this.evaluateJobRelevanceWithMl(
        job,
        completedResumes,
      );
      return {
        ...job,
        relevance: publicRel,
      };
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

    const createApplication = async (
      db: Prisma.TransactionClient,
      { fileKey, fileName, fileUrl }: Pick<Resume, 'fileKey' | 'fileName' | 'fileUrl'>,
      savedResumeId: string | null,
    ) => {
      const application = await db.jobApplication.create({
        data: {
          jobId,
          applicantId,
          resumeId: savedResumeId,
          resumeUrl: fileUrl,
          resumeFileName: fileName,
          status: ApplicationStatus.PROCESSING,
          skillsScore: 0,
          experienceScore: 0,
          projectScore: 0,
          proofOfWorkScore: 0,
          parsedInfo: { fileKey, fileName },
        },
      });

      return { application, fileKey, fileName };
    };

    let submission: Awaited<ReturnType<typeof createApplication>>;
    if (resumeId) {
      submission = await this.prisma.$transaction(async (tx) => {
        // Hold the row until the application stores its reference to the PDF.
        const [resume] = await tx.$queryRaw<
          Pick<Resume, 'id' | 'userId' | 'fileKey' | 'fileName' | 'fileUrl'>[]
        >`
          SELECT id, "userId", "fileKey", "fileName", "fileUrl"
          FROM "Resume"
          WHERE id = ${resumeId}
          FOR KEY SHARE
        `;

        if (!resume) {
          throw new NotFoundException('Resume not found');
        }
        if (resume.userId !== applicantId) {
          throw new ForbiddenException(
            'You do not have permission to use this resume',
          );
        }

        return createApplication(tx, resume, resume.id);
      });
    } else if (file) {
      const stored = await this.storage.saveFile(
        file.buffer,
        file.originalname,
      );
      submission = await createApplication(this.prisma, stored, null);
    } else {
      throw new BadRequestException(
        'Either a resume file or resumeId is required',
      );
    }

    const { application, fileKey, fileName } = submission;
    try {
      await this.resumeQueue.add('score-application', {
        applicationId: application.id,
        jobId,
        applicantId,
        resumeId: application.resumeId,
        fileKey,
        fileName,
      });
    } catch (err) {
      await this.prisma.jobApplication
        .delete({ where: { id: application.id } })
        .catch(() => null);
      if (!application.resumeId) {
        await this.storage.deleteFile(fileKey).catch(() => null);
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

  async getJobRanking(jobId: string, recruiterId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { recruiterId: true, rankingConfig: true, requiredSkills: true, preferredSkills: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Forbidden to access this resource');
    }

    const applications = await this.prisma.jobApplication.findMany({
      where: { jobId },
      select: { id: true, status: true, createdAt: true, parsedInfo: true },
    });
    const config = readRankingConfig(job.rankingConfig);
    const inputs = applications.map(rankingInput);
    const batch = await this.mlService.reweightCandidates(
      config,
      [...job.requiredSkills, ...job.preferredSkills].some((skill) => Boolean(skill.trim())),
      inputs.filter((input): input is RankingInput => typeof input !== 'string'),
    );
    return {
      rankingConfig: config,
      effectiveWeights: batch.effective_weights,
      candidates: orderApplications(applications, inputs, batch.items),
    };
  }

  /** Get all applications for a job with recruiter notes. */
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
