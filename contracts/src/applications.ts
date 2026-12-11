import { z } from 'zod';
import { isoDateTimeSchema } from './common.js';
import { employmentTypeSchema, workModeSchema } from './jobs.js';

export const APPLICATION_STATUSES = [
  'PROCESSING',
  'APPLIED',
  'REVIEWING',
  'SHORTLISTED',
  'INTERVIEWING',
  'REJECTED',
  'WITHDRAWN',
] as const;
export const applicationStatusEnumSchema = z.enum(APPLICATION_STATUSES);
export type ApplicationStatus = z.infer<typeof applicationStatusEnumSchema>;

export const RECRUITER_EDITABLE_STATUSES = [
  'APPLIED',
  'REVIEWING',
  'SHORTLISTED',
  'INTERVIEWING',
  'REJECTED',
] as const;
export const applicationStatusSchema = z.object({
  status: z.enum(RECRUITER_EDITABLE_STATUSES),
});
export type ApplicationStatusInput = z.infer<typeof applicationStatusSchema>;
export type applicationStatusInput = ApplicationStatusInput;

/**
 * Forward-only hiring pipeline transitions (Model A):
 * Applied -> Under Review -> Shortlisted -> Interviewing -> Rejected
 * Forward skipping and rejection from any active stage are permitted;
 * backward transitions and edits to terminal/processing states are blocked.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  PROCESSING: [],
  APPLIED: ['REVIEWING', 'SHORTLISTED', 'INTERVIEWING', 'REJECTED'],
  REVIEWING: ['SHORTLISTED', 'INTERVIEWING', 'REJECTED'],
  SHORTLISTED: ['INTERVIEWING', 'REJECTED'],
  INTERVIEWING: ['REJECTED'],
  REJECTED: [],
  WITHDRAWN: [],
};

export const applicationParamsSchema = z.object({
  jobId: z.string().uuid('invalid jobId'),
  applicationId: z.string().uuid('invalid application Id'),
});
export type ApplicationParamsInput = z.infer<typeof applicationParamsSchema>;
export type applicationParamsInput = ApplicationParamsInput;

export const noteParamsSchema = applicationParamsSchema.extend({
  noteId: z.string().uuid('invalid noteId'),
});
export type NoteParamsInput = z.infer<typeof noteParamsSchema>;

export const applicationIdParamSchema = z.object({
  applicationId: z.string().uuid('invalid application Id'),
});
export type ApplicationIdParamInput = z.infer<typeof applicationIdParamSchema>;

export const withdrawApplicationSchema = z.object({
  reason: z.string().max(500).optional(),
});
export type WithdrawApplicationInput = z.infer<typeof withdrawApplicationSchema>;

export const addCandidateNoteSchema = z.object({
  noteText: z.string().trim().min(1, 'Note text is required').max(2000),
});
export type AddCandidateNoteInput = z.infer<typeof addCandidateNoteSchema>;

export const applicationNoteResponseSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  noteText: z.string(),
  createdAt: isoDateTimeSchema,
});
export type ApplicationNoteResponse = z.infer<typeof applicationNoteResponseSchema>;

export const applicationApplicantSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  githubProfile: z.unknown().nullish(),
});

export const jobApplicationResponseSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  applicantId: z.string(),
  resumeId: z.string().nullable(),
  resumeUrl: z.string().nullable(),
  resumeFileName: z.string().nullable(),
  status: applicationStatusEnumSchema,
  skillsScore: z.number(),
  experienceScore: z.number(),
  projectScore: z.number(),
  proofOfWorkScore: z.number(),
  parsedInfo: z.unknown().nullish(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  applicant: applicationApplicantSchema.optional(),
  notes: z.array(applicationNoteResponseSchema).optional(),
  job: z
    .object({
      id: z.string(),
      title: z.string(),
      location: z.string().nullable(),
      workMode: workModeSchema,
      employmentType: employmentTypeSchema,
      isActive: z.boolean(),
      recruiter: z
        .object({
          name: z.string(),
          email: z.string(),
        })
        .optional(),
    })
    .optional(),
});
export type JobApplicationResponse = z.infer<typeof jobApplicationResponseSchema>;
export const jobApplicationsListResponseSchema = z.array(jobApplicationResponseSchema);
export const applicationNotesListResponseSchema = z.array(applicationNoteResponseSchema);
