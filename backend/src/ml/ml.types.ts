import { z } from 'zod';
import {
  defaultRankingConfig,
  evaluationStatusSchema as evaluationStatus,
  pillarScoresSchema as scores,
  rankingConfigSchema,
  readRankingConfig,
  scoringSectionSchema as scoringSection,
  type MacroPreset,
  type PillarScores,
  type RankingConfig,
  type ScoringSection,
} from '@hirelens/contracts';

export {
  defaultRankingConfig,
  evaluationStatus,
  rankingConfigSchema,
  readRankingConfig,
  scores,
  scoringSection,
};
export type { MacroPreset, PillarScores, RankingConfig, ScoringSection };

export interface JobDescriptionProfile {
  title: string;
  required_skills: string[];
  preferred_skills?: string[];
  target_yoe?: number;
  max_yoe?: number;
  target_seniority?: string;
  role_preset?: MacroPreset;
  macro_weights?: Partial<PillarScores> | null;
  pillar_presets?: PillarPresets | null;
  pillar_weights?: PillarWeights | null;
}

type PillarPresets = {
  experience?: 'balanced' | 'tenure_heavy' | 'seniority_focus' | 'stability_focus';
  projects?: 'balanced' | 'stack_heavy' | 'complexity_focus' | 'metrics_driven';
  proof_of_work?: 'balanced' | 'backend' | 'frontend' | 'ml_data';
};

type PillarWeights = {
  skills?: Partial<Record<'required' | 'preferred', number>>;
  experience?: Partial<Record<'tenure_fit' | 'seniority_fit' | 'stability', number>>;
  projects?: Partial<Record<'stack_alignment' | 'complexity' | 'impact_metrics', number>>;
  proof_of_work?: Partial<Record<'code_repos' | 'live_deployments' | 'problem_solving' | 'hackathons', number>>;
};

export interface ScoreCandidateOptions {
  macro_weights?: Partial<PillarScores> | null;
  preset?: MacroPreset | null;
}

const sectionStatus = z.enum(['extracted', 'recovered', 'absent', 'failed']);
const sectionStatuses = z.strictObject({
  skills: sectionStatus,
  education: sectionStatus,
  projects: sectionStatus,
  experience: sectionStatus,
});
const text = z.string().nullish();
const emailAddress = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const links = z.record(z.string(), z.string().nullable()).transform((entries) =>
  Object.fromEntries(Object.entries(entries).filter(([key, value]) => {
    const link = value?.trim() ?? '';
    return key.trim().toLowerCase() !== 'email'
      && !emailAddress.test(link)
      && !link.toLowerCase().startsWith('mailto:');
  })),
);
const textList = z.array(z.string());
const skill = z.union([z.string(), z.strictObject({ name: z.string(), source: z.string().optional() })]);
const projectLinkEntry = z.object({ label: text, url: z.string() });
const projectLink = z.union([z.string(), projectLinkEntry]);
const project = z.object({
  name: z.string(),
  description: z.string(),
  tech_stack: textList,
  date_or_duration: text,
  link: text,
  links: z.array(projectLink),
});
const experience = z.object({
  title: text,
  company: text,
  start_date: text,
  end_date: text,
  duration_months: z.number().int().nonnegative(),
  location: text,
  bullets: textList,
  mentioned_skills: textList,
});
const education = z.object({
  institution: text,
  degree: text,
  field_of_study: text,
  start_date: text,
  end_date: text,
  gpa_or_score: text,
});
const metadata = z.object({ links: links.optional() });

export const parsedResumeSchema = z.strictObject({
  status: z.literal('success'),
  metadata: metadata.strict(),
  skills: z.array(skill),
  education: z.array(education.strict()),
  experience_entries: z.array(experience.strict()),
  total_experience_months: z.number().int().nonnegative(),
  projects: z.array(project.extend({
    links: z.array(z.union([z.string(), projectLinkEntry.strict()])),
  }).strict()),
  skills_block_raw: z.string().optional(),
  projects_raw: z.string().optional(),
  achievements_raw: z.string().optional(),
  section_status: sectionStatuses,
});

export const applicationResumeSchema = z.object({
  metadata: metadata.optional().catch(undefined),
  experience_entries: z.array(experience.partial()).optional().catch(undefined),
  education: z.union([z.array(education), z.string()]).optional().catch(undefined),
  total_experience_months: z.number().optional().catch(undefined),
  section_status: sectionStatuses.strip().optional().catch(undefined),
});

const legacyMonths = z.union([
  z.number().int().nonnegative(),
  z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().nonnegative()),
]);

// Saved resumes from before the compact contract can omit fields and use legacy project links.
export const candidateScoringSchema = z.object({
  metadata: metadata.optional(),
  skills: z.array(z.union([z.string(), z.object({ name: z.string() })])).optional(),
  experience_entries: z.array(experience.omit({ location: true, bullets: true }).partial().extend({
    duration_months: legacyMonths.nullish(),
  })).optional(),
  total_experience_months: legacyMonths.optional(),
  projects: z.array(project.omit({ date_or_duration: true }).partial().extend({
    title: text,
    github_link: text,
    url: text,
    repo: text,
  })).optional(),
  skills_block_raw: text,
  projects_raw: text,
  achievements_raw: text,
  section_status: sectionStatuses.strip().nullish(),
  github_telemetry: z.object({
    verified: z.boolean().optional(),
    username: text,
    github_username: text,
    publicRepoNames: textList.optional(),
    forkedRepoNames: textList.optional(),
    repos: z.array(z.object({
      name: z.string(),
      full_name: text,
      fork: z.boolean().optional(),
      private: z.boolean().optional(),
    })).optional(),
  }).nullish(),
});

export const candidateScoreSchema = z.strictObject({
  match_score: z.number(),
  pillar_scores: scores,
  evaluation_status: evaluationStatus,
  failed_sections: z.array(scoringSection),
  failed_scoring_sections: z.array(scoringSection),
  above_max_experience: z.boolean().nullish(),
  pillar_details: z.strictObject({
    skills: z.strictObject({ audit: z.strictObject({
      matched_required: textList,
      missing_required: textList,
      matched_preferred: textList,
    }) }),
    proof_of_work: z.strictObject({
      sub_scores: z.strictObject({
        code_repos: z.number(),
        live_deployments: z.number(),
        problem_solving: z.number(),
        hackathons: z.number(),
      }),
      evidence: z.strictObject({
        project_repos: textList,
        live_demos: textList,
        github_verification: z.strictObject({
          verified_projects: textList,
          unverified_projects: textList,
          forked_projects: textList.optional(),
          project_count: z.number(),
          average_score: z.number(),
        }),
      }),
    }),
  }),
  executive_summary: z.strictObject({
    top_strengths: textList,
    potential_risks: textList,
    recommendation: z.string(),
  }),
}).refine(
  (evaluation) => (evaluation.evaluation_status === 'provisional') === (evaluation.failed_sections.length > 0),
  { message: 'Evaluation status must agree with its failed sections' },
);

export const mlErrorSchema = z.strictObject({
  detail: z.strictObject({
    code: z.enum(['INVALID_REQUEST', 'RESUME_UNREADABLE', 'ML_INTERNAL_ERROR']),
    message: z.string(),
  }),
});

export type RankingInput = {
  pillar_scores: PillarScores;
  failed_scoring_sections: ScoringSection[];
};
export const rankingBatchSchema = z.strictObject({
  effective_weights: scores,
  items: z.array(z.strictObject({
    match_score: z.number(),
    sort_score: z.number(),
    tier: z.enum(['exceptional', 'strong', 'moderate', 'marginal', 'weak']),
    evaluation_status: evaluationStatus,
    failed_sections: z.array(scoringSection),
    recommendation: z.string(),
  }).refine((item) => (item.evaluation_status === 'provisional') === (item.failed_sections.length > 0))),
});
export type RankingBatch = z.infer<typeof rankingBatchSchema>;

export type CandidateScoreResponse = z.infer<typeof candidateScoreSchema>;
export type ParsedResumeResponse = z.infer<typeof parsedResumeSchema>;
