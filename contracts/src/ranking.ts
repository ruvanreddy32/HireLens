import { z } from 'zod';

export const MACRO_PRESET_KEYS = [
  'balanced',
  'early_career_hacker',
  'enterprise_staff',
  'open_source_specialist',
  'deep_tech_r_and_d',
] as const;
export const macroPresetSchema = z.enum(MACRO_PRESET_KEYS);
export type MacroPreset = z.infer<typeof macroPresetSchema>;

export const PILLAR_KEYS = ['skills', 'experience', 'projects', 'proof_of_work'] as const;
export type PillarKey = (typeof PILLAR_KEYS)[number];

const rankingWeightSchema = z.number().finite().min(0).max(100);
const normalizedWeightSchema = z.number().finite().min(0).max(1);

export const customRankingWeightsSchema = z
  .strictObject({
    skills: rankingWeightSchema,
    experience: rankingWeightSchema,
    projects: rankingWeightSchema,
    proof_of_work: rankingWeightSchema,
  })
  .refine((weights) => Object.values(weights).some((weight) => weight > 0), {
    message: 'At least one weight must be positive',
  });

export const rankingConfigSchema = z.discriminatedUnion('preset', [
  z.strictObject({ preset: macroPresetSchema }),
  z.strictObject({ preset: z.literal('custom'), weights: customRankingWeightsSchema }),
]);
export type RankingConfig = z.infer<typeof rankingConfigSchema>;

export const defaultRankingConfig: RankingConfig = { preset: 'balanced' };

export function readRankingConfig(value: unknown): RankingConfig {
  const config = rankingConfigSchema.safeParse(value);
  return config.success ? config.data : defaultRankingConfig;
}

export const pillarScoresSchema = z.strictObject({
  skills: z.number(),
  experience: z.number(),
  projects: z.number(),
  proof_of_work: z.number(),
});
export type PillarScores = z.infer<typeof pillarScoresSchema>;

export const effectiveWeightsSchema = z
  .strictObject({
    skills: normalizedWeightSchema,
    experience: normalizedWeightSchema,
    projects: normalizedWeightSchema,
    proof_of_work: normalizedWeightSchema,
  })
  .refine((weights) => Object.values(weights).some((weight) => weight > 0), {
    message: 'Effective weights must include at least one positive weight',
  });
export type EffectiveWeights = z.infer<typeof effectiveWeightsSchema>;

export const SCORING_SECTIONS = ['skills', 'experience', 'projects'] as const;
export const scoringSectionSchema = z.enum(SCORING_SECTIONS);
export type ScoringSection = z.infer<typeof scoringSectionSchema>;

export const EVALUATION_STATUSES = ['complete', 'provisional'] as const;
export const evaluationStatusSchema = z.enum(EVALUATION_STATUSES);
export type EvaluationStatus = z.infer<typeof evaluationStatusSchema>;

export const RANKING_EVALUATION_STATUSES = [
  'complete',
  'provisional',
  'pending',
  'failed',
  'unscored',
] as const;
export const rankingEvaluationStatusSchema = z.enum(RANKING_EVALUATION_STATUSES);
export type RankingEvaluationStatus = z.infer<typeof rankingEvaluationStatusSchema>;

export const MATCH_TIERS = ['exceptional', 'strong', 'moderate', 'marginal', 'weak'] as const;
export const matchTierSchema = z.enum(MATCH_TIERS);
export type MatchTier = z.infer<typeof matchTierSchema>;

export const jobRankingCandidateSchema = z
  .strictObject({
    applicationId: z.string().min(1),
    evaluationStatus: rankingEvaluationStatusSchema,
    failedSections: z.array(scoringSectionSchema),
    matchScore: z.number().finite().min(0).max(100).nullable(),
    tier: matchTierSchema.nullable(),
    recommendation: z.string().nullable(),
    rank: z.number().int().positive().nullable(),
  })
  .superRefine((row, ctx) => {
    const isProvisional = row.evaluationStatus === 'provisional';
    if (isProvisional !== (row.failedSections.length > 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Evaluation status must agree with failedSections',
      });
    }
    if (row.evaluationStatus === 'complete') {
      if (row.matchScore === null || row.tier === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Complete evaluation requires matchScore and tier',
        });
      }
    } else if (row.matchScore !== null || row.tier !== null || row.rank !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Incomplete evaluation cannot carry matchScore, tier, or rank',
      });
    }
  });
export type JobRankingCandidate = z.infer<typeof jobRankingCandidateSchema>;

export const jobRankingResponseSchema = z
  .strictObject({
    rankingConfig: rankingConfigSchema,
    effectiveWeights: effectiveWeightsSchema,
    candidates: z.array(jobRankingCandidateSchema),
  })
  .superRefine((payload, ctx) => {
    const ids = new Set<string>();
    let expectedRank = 0;
    let reachedUnranked = false;

    for (const row of payload.candidates) {
      if (ids.has(row.applicationId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate applicationId in ranking: ${row.applicationId}`,
        });
        return;
      }
      ids.add(row.applicationId);

      if (row.rank !== null) {
        if (reachedUnranked || row.rank !== ++expectedRank) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Ranked candidates must have sequential 1-based ranks before unranked rows',
          });
          return;
        }
      } else {
        reachedUnranked = true;
      }
    }
  });
export type JobRankingResponse = z.infer<typeof jobRankingResponseSchema>;

export function parseJobRanking(response: unknown): JobRankingResponse {
  const parsed = jobRankingResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The server returned an invalid candidate ranking.');
  }
  return parsed.data;
}

export const listJobCandidatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
  status: z
    .enum(['PROCESSING', 'APPLIED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEWING', 'REJECTED', 'WITHDRAWN'])
    .optional(),
  tier: matchTierSchema.optional(),
});
export type ListJobCandidatesQueryInput = z.infer<typeof listJobCandidatesQuerySchema>;

export const paginatedJobCandidateRowSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  applicantId: z.string(),
  applicantName: z.string(),
  applicantEmail: z.string(),
  status: z.enum(['PROCESSING', 'APPLIED', 'REVIEWING', 'SHORTLISTED', 'INTERVIEWING', 'REJECTED', 'WITHDRAWN']),
  skillsScore: z.number(),
  experienceScore: z.number(),
  projectScore: z.number(),
  proofOfWorkScore: z.number(),
  evaluationStatus: rankingEvaluationStatusSchema,
  failedSections: z.array(scoringSectionSchema),
  matchScore: z.number().nullable(),
  tier: matchTierSchema.nullable(),
  rank: z.number().int().positive().nullable(),
  createdAt: z.string(),
});
export type PaginatedJobCandidateRow = z.infer<typeof paginatedJobCandidateRowSchema>;

export const jobCandidateStageCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  APPLIED: z.number().int().nonnegative(),
  PROCESSING: z.number().int().nonnegative(),
  REVIEWING: z.number().int().nonnegative(),
  SHORTLISTED: z.number().int().nonnegative(),
  INTERVIEWING: z.number().int().nonnegative(),
  REJECTED: z.number().int().nonnegative(),
  WITHDRAWN: z.number().int().nonnegative(),
});
export type JobCandidateStageCounts = z.infer<typeof jobCandidateStageCountsSchema>;

export const paginatedJobCandidatesResponseSchema = z.object({
  items: z.array(paginatedJobCandidateRowSchema),
  pagination: z.object({
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    hasNextPage: z.boolean(),
    hasPrevPage: z.boolean(),
  }),
  stageCounts: jobCandidateStageCountsSchema,
  rankingConfig: rankingConfigSchema,
  effectiveWeights: effectiveWeightsSchema,
});
export type PaginatedJobCandidatesResponse = z.infer<typeof paginatedJobCandidatesResponseSchema>;
