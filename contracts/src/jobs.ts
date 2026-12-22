import { z } from 'zod';
import { isoDateTimeSchema } from './common.js';
import { rankingConfigSchema } from './ranking.js';

export const WORK_MODES = ['ONSITE', 'REMOTE', 'HYBRID'] as const;
export const workModeSchema = z.enum(WORK_MODES);
export type WorkMode = z.infer<typeof workModeSchema>;

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'INTERNSHIP'] as const;
export const employmentTypeSchema = z.enum(EMPLOYMENT_TYPES);
export type EmploymentType = z.infer<typeof employmentTypeSchema>;

export const JOB_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED'] as const;
export const jobStatusSchema = z.enum(JOB_STATUSES);
export type JobStatus = z.infer<typeof jobStatusSchema>;

export const jobIdSchema = z.object({
  jobId: z.string().uuid('Invalid job ID'),
});
export type JobIdInput = z.infer<typeof jobIdSchema>;
export type jobIdInput = JobIdInput;

export const jobFields = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(100, 'Maximum length of 100 characters is crossed'),
  description: z
    .string()
    .max(10000, 'Maximum length of 10000 exceeded')
    .optional(),
  location: z.string().optional(),
  workMode: workModeSchema.optional(),
  employmentType: employmentTypeSchema.optional(),
  minExperience: z.number().nonnegative().optional(),
  maxExperience: z.number().nonnegative().optional(),
  education: z.string().optional(),
  requiredSkills: z.array(z.string()).optional(),
  preferredSkills: z.array(z.string()).optional(),
  rankingConfig: rankingConfigSchema.optional(),
  minSalary: z.number().optional(),
  maxSalary: z.number().optional(),
  status: jobStatusSchema.optional(),
  isActive: z.boolean().optional(),
});

export const createJob = jobFields.extend({
  description: jobFields.shape.description.default(''),
  location: jobFields.shape.location.default(''),
  workMode: jobFields.shape.workMode.default('HYBRID'),
  employmentType: jobFields.shape.employmentType.default('FULL_TIME'),
  minExperience: jobFields.shape.minExperience.default(0),
  requiredSkills: jobFields.shape.requiredSkills.default([]),
  preferredSkills: jobFields.shape.preferredSkills.default([]),
});
export type CreateJobInput = z.infer<typeof createJob>;
export type createJobInput = CreateJobInput;

export const updateJobSchema = jobFields.partial();
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type updateJobInput = UpdateJobInput;

export const RELEVANCE_TIERS = ['HIGHLY_RELEVANT', 'RELEVANT', 'LOW', 'UNRATED'] as const;
export const relevanceTierSchema = z.enum(RELEVANCE_TIERS);
export type RelevanceTier = z.infer<typeof relevanceTierSchema>;

export const perResumeRelevanceSchema = z.object({
  resumeId: z.string(),
  resumeTitle: z.string(),
  isPrimary: z.boolean(),
  tier: relevanceTierSchema,
  label: z.enum(['Highly Relevant', 'Relevant']).nullable(),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  matchedCount: z.number().int().nonnegative(),
  totalRequired: z.number().int().nonnegative(),
  meetsExperience: z.boolean(),
  isBestFit: z.boolean(),
});

export const jobRelevanceSchema = z.object({
  tier: relevanceTierSchema,
  label: z.enum(['Highly Relevant', 'Relevant']).nullable(),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  matchedCount: z.number().int().nonnegative(),
  totalRequired: z.number().int().nonnegative(),
  meetsExperience: z.boolean(),
  bestResumeId: z.string().nullable(),
  perResume: z.array(perResumeRelevanceSchema),
});
export type JobRelevance = z.infer<typeof jobRelevanceSchema>;

export const savedJobsListSchema = z.array(z.object({
  id: z.string(),
  title: z.string(),
  location: z.string().nullable(),
  status: jobStatusSchema,
  workMode: workModeSchema,
}));

export const jobResponseSchema = z.object({
  id: z.string(),
  recruiterId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  workMode: workModeSchema,
  employmentType: employmentTypeSchema,
  minExperience: z.number(),
  maxExperience: z.number().nullable(),
  education: z.string().nullable(),
  requiredSkills: z.array(z.string()),
  preferredSkills: z.array(z.string()),
  rankingConfig: z.unknown().nullish(),
  minSalary: z.number().nullable(),
  maxSalary: z.number().nullable(),
  status: jobStatusSchema,
  isActive: z.boolean(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  relevance: jobRelevanceSchema.optional(),
  _count: z
    .object({
      applications: z.number().int().nonnegative(),
    })
    .optional(),
});
export type JobResponse = z.infer<typeof jobResponseSchema>;
export const JOB_SORT_OPTIONS = ['NEWEST', 'SALARY'] as const;
export const jobSortOptionSchema = z.enum(JOB_SORT_OPTIONS);
export type JobSortOption = z.infer<typeof jobSortOptionSchema>;

export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
  workMode: workModeSchema.optional(),
  sortBy: jobSortOptionSchema.default('NEWEST'),
});
export type ListJobsQueryInput = z.infer<typeof listJobsQuerySchema>;

export const paginationMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPrevPage: z.boolean(),
});
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export const jobsListResponseSchema = z.array(jobResponseSchema);
export const paginatedJobsResponseSchema = z.object({
  items: z.array(jobResponseSchema),
  pagination: paginationMetaSchema,
});
export type PaginatedJobsResponse = z.infer<typeof paginatedJobsResponseSchema>;
