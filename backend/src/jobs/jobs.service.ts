import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { StorageService } from 'src/storage/storage.service';
import {
  ALLOWED_STATUS_TRANSITIONS,
  readRankingConfig,
  type createJobInput,
  type ListJobCandidatesQueryInput,
  type ListJobsQueryInput,
  type updateJobInput,
} from '@hirelens/contracts';
import 'multer';
import { ApplicationStatus, Prisma, type Resume } from '@prisma/client';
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
    if (
      data.minSalary !== undefined &&
      data.maxSalary !== undefined &&
      data.maxSalary < data.minSalary
    ) {
      throw new BadRequestException('Maximum salary cannot be less than minimum salary');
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

  async getActiveJobs(userId?: string, query?: Partial<ListJobsQueryInput>) {
    const page = Math.max(1, Number(query?.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(query?.limit ?? 10)));
    const skip = (page - 1) * limit;
    const trimmedSearch = query?.search?.trim() || '';
    const workMode = query?.workMode;
    const sortBy = query?.sortBy === 'SALARY' ? 'SALARY' : 'NEWEST';

    const where: Prisma.JobWhereInput = {
      status: 'ACTIVE',
      isActive: true,
      ...(workMode ? { workMode } : {}),
    };

    if (trimmedSearch) {
      const pattern = `%${trimmedSearch}%`;
      const matchingRows = await this.prisma.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT "id"
          FROM "Job"
          WHERE "status" = 'ACTIVE'
            AND "isActive" = true
            AND (
              "title" ILIKE ${pattern}
              OR COALESCE("location", '') ILIKE ${pattern}
              OR EXISTS (
                SELECT 1
                FROM unnest("requiredSkills") AS skill
                WHERE skill ILIKE ${pattern}
              )
            )
        `,
      );
      const matchedIds = matchingRows.map((row) => row.id);

      if (matchedIds.length === 0) {
        return {
          items: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          },
        };
      }

      where.id = { in: matchedIds };
    }

    const orderBy: Prisma.JobOrderByWithRelationInput[] =
      sortBy === 'SALARY'
        ? [{ maxSalary: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }];

    const [total, jobs, completedResumes] = await Promise.all([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
      this.getCompletedUserResumes(userId),
    ]);

    const primaryResume = completedResumes.find((r) => r.isPrimary);
    const primaryOnly = primaryResume ? [primaryResume] : [];

    const items = await Promise.all(
      jobs.map(async (job) => {
        const { _rankScore, ...publicRel } = await this.evaluateJobRelevanceWithMl(
          job,
          primaryOnly,
        );
        return {
          ...job,
          relevance: publicRel,
        };
      }),
    );

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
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
    let uploadedFileKey: string | null = null;
    try {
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
        uploadedFileKey = stored.fileKey;
        submission = await createApplication(this.prisma, stored, null);
      } else {
        throw new BadRequestException(
          'Either a resume file or resumeId is required',
        );
      }
    } catch (err) {
      if (uploadedFileKey) {
        await this.storage.deleteFile(uploadedFileKey).catch(() => null);
      }
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('You have already applied for this job');
      }
      throw err;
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

    const result = await this.prisma.jobApplication.updateMany({
      where: { id: applicationId, status: application.status },
      data: {
        status: ApplicationStatus.WITHDRAWN,
        parsedInfo: {
          ...currentParsed,
          withdrawalReason: reason || 'Voluntarily withdrawn by applicant',
          withdrawnAt: new Date().toISOString(),
        },
      },
    });
    if (result.count === 0) {
      throw new ConflictException(
        'Application status changed before your withdrawal. Please refresh and try again.',
      );
    }

    return this.prisma.jobApplication.findUnique({
      where: { id: applicationId },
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

  async getJobCandidatesPaginated(
    jobId: string,
    recruiterId: string,
    query?: Partial<ListJobCandidatesQueryInput>,
  ) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        recruiterId: true,
        rankingConfig: true,
        requiredSkills: true,
        preferredSkills: true,
      },
    });
    if (!job) throw new NotFoundException('Job not found');
    if (job.recruiterId !== recruiterId) {
      throw new ForbiddenException('Forbidden to access this resource');
    }

    const page = Math.max(1, Number(query?.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(query?.limit ?? 10)));
    const offset = (page - 1) * limit;
    const trimmedSearch = query?.search?.trim().toLowerCase() || '';
    const statusFilter = query?.status;
    const tierFilter = query?.tier;

    // Aggregate stage counts across the whole job
    const [grouped, applications] = await Promise.all([
      this.prisma.jobApplication.groupBy({
        by: ['status'],
        where: { jobId },
        _count: { status: true },
      }),
      this.prisma.jobApplication.findMany({
        where: { jobId },
        select: {
          id: true,
          jobId: true,
          applicantId: true,
          status: true,
          skillsScore: true,
          experienceScore: true,
          projectScore: true,
          proofOfWorkScore: true,
          createdAt: true,
          parsedInfo: true,
          applicant: {
            select: { name: true, email: true },
          },
        },
      }),
    ]);

    const stageCounts = {
      all: 0,
      APPLIED: 0,
      PROCESSING: 0,
      REVIEWING: 0,
      SHORTLISTED: 0,
      INTERVIEWING: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };
    for (const row of grouped) {
      stageCounts[row.status] = row._count.status;
      stageCounts.all += row._count.status;
    }

    const rankingConfig = readRankingConfig(job.rankingConfig);
    const inputs = applications.map(rankingInput);
    const batch = await this.mlService.reweightCandidates(
      rankingConfig,
      [...job.requiredSkills, ...job.preferredSkills].some((skill) => Boolean(skill.trim())),
      inputs.filter((input): input is RankingInput => typeof input !== 'string'),
    );
    const ordered = orderApplications(applications, inputs, batch.items);
    const appById = new Map(applications.map((app) => [app.id, app]));

    const filtered = ordered
      .map((ranked) => {
        const app = appById.get(ranked.applicationId);
        if (!app) return null;
        return {
          id: app.id,
          jobId: app.jobId,
          applicantId: app.applicantId,
          applicantName: app.applicant.name,
          applicantEmail: app.applicant.email,
          status: app.status,
          skillsScore: app.skillsScore,
          experienceScore: app.experienceScore,
          projectScore: app.projectScore,
          proofOfWorkScore: app.proofOfWorkScore,
          evaluationStatus: ranked.evaluationStatus,
          failedSections: ranked.failedSections,
          matchScore: ranked.matchScore,
          tier: ranked.tier,
          rank: ranked.rank,
          createdAt: app.createdAt.toISOString(),
        };
      })
      .filter((row): row is NonNullable<typeof row> => {
        if (!row) return false;
        if (statusFilter && row.status !== statusFilter) return false;
        if (tierFilter && row.tier !== tierFilter) return false;
        if (trimmedSearch) {
          const matchesName = row.applicantName.toLowerCase().includes(trimmedSearch);
          const matchesEmail = row.applicantEmail.toLowerCase().includes(trimmedSearch);
          if (!matchesName && !matchesEmail) return false;
        }
        return true;
      });

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const items = filtered.slice(offset, offset + limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
      stageCounts,
      rankingConfig,
      effectiveWeights: batch.effective_weights,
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

  // Read the original PDF recorded for this application (recruiter access).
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

  // Read the original PDF recorded for a job seeker's own application.
  async getMyApplicationResume(applicationId: string, applicantId: string) {
    const application = await this.prisma.jobApplication.findUnique({
      where: { id: applicationId },
      select: {
        applicantId: true,
        parsedInfo: true,
        resume: { select: { fileKey: true } },
      },
    });

    if (!application || application.applicantId !== applicantId) {
      throw new NotFoundException('Application not found');
    }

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

    const result = await this.prisma.jobApplication.updateMany({
      where: { id: applicationId, status: application.status },
      data: { status },
    });
    if (result.count === 0) {
      throw new ConflictException(
        'Application status changed concurrently. Please refresh and try again.',
      );
    }

    return this.prisma.jobApplication.findUnique({
      where: { id: applicationId },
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
      include: {
        application: {
          select: { jobId: true, job: { select: { recruiterId: true } } },
        },
      },
    });
    if (
      !note ||
      note.applicationId !== applicationId ||
      note.application.jobId !== jobId
    ) {
      throw new NotFoundException('Note not found');
    }
    if (note.application.job.recruiterId !== recruiterId || note.authorId !== recruiterId) {
      throw new ForbiddenException('You can only delete your own notes');
    }

    return this.prisma.applicationNote.delete({ where: { id: noteId } });
  }

  async getApplicationActivity(applicantId: string) {
    const where = { application: { applicantId } };
    const application = { select: { job: { select: { title: true } } } };
    const [updates, reminders] = await Promise.all([
      this.prisma.applicationStageUpdate.findMany({
        where, include: { application },
        orderBy: [{ changedAt: 'desc' }, { id: 'desc' }], take: 10,
      }),
      this.prisma.applicationFollowUp.findMany({
        where, include: { application },
        orderBy: [{ dueOn: 'asc' }, { applicationId: 'asc' }],
      }),
    ]);
    return {
      updates: updates.map(({ application, ...update }) => ({ ...update, jobTitle: application.job.title })),
      reminders: reminders.map(({ applicationId, dueOn, application }) => ({
        applicationId, jobTitle: application.job.title, dueOn: dueOn.toISOString().slice(0, 10),
      })),
    };
  }

  async setFollowUp(applicantId: string, applicationId: string, dueOn: string | null) {
    const application = await this.prisma.jobApplication.findFirst({
      where: { id: applicationId, applicantId }, select: { id: true },
    });
    if (!application) throw new NotFoundException('Application unavailable');

    if (dueOn === null) {
      await this.prisma.applicationFollowUp.deleteMany({ where: { applicationId } });
    } else {
      const date = new Date(`${dueOn}T00:00:00.000Z`);
      await this.prisma.applicationFollowUp.upsert({
        where: { applicationId }, create: { applicationId, dueOn: date }, update: { dueOn: date },
      });
    }
    return { dueOn };
  }

  async setPersonalNote(applicantId: string, applicationId: string, noteText: string | null) {
    const application = await this.prisma.jobApplication.findFirst({
      where: { id: applicationId, applicantId },
      select: { id: true },
    });
    if (!application) throw new NotFoundException('Application unavailable');

    const trimmed = noteText?.trim() || '';
    if (!trimmed) {
      await this.prisma.applicationPersonalNote.deleteMany({ where: { applicationId } });
      return null;
    }

    const saved = await this.prisma.applicationPersonalNote.upsert({
      where: { applicationId },
      create: { applicationId, noteText: trimmed },
      update: { noteText: trimmed },
      select: { noteText: true, updatedAt: true },
    });
    return saved;
  }

  async getSavedJobs(userId: string) {
    const bookmarks = await this.prisma.savedJob.findMany({
      where: { userId, job: { status: { not: 'DRAFT' } } },
      select: { job: { select: { id: true, title: true, location: true, status: true, workMode: true } } },
      orderBy: [{ createdAt: 'desc' }, { jobId: 'asc' }],
    });
    return bookmarks.map(({ job }) => job);
  }

  async saveJob(userId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, status: { not: 'DRAFT' } },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job unavailable');
    await this.prisma.savedJob.createMany({
      data: [{ userId, jobId }],
      skipDuplicates: true,
    });
    return { saved: true };
  }

  async removeSavedJob(userId: string, jobId: string) {
    await this.prisma.savedJob.deleteMany({ where: { userId, jobId } });
    return { saved: false };
  }

  async getMyApplications(applicantId: string) {
    return this.prisma.jobApplication.findMany({
      where: {
        applicantId,
      },
      include: {
        personalNote: {
          select: {
            noteText: true,
            updatedAt: true,
          },
        },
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
