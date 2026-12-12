import { z } from 'zod';
import { isoDateTimeSchema } from './common.js';

export const MAX_RESUMES = 4;

export const PARSE_STATUSES = ['PROCESSING', 'COMPLETED', 'FAILED'] as const;
export const parseStatusSchema = z.enum(PARSE_STATUSES);
export type ParseStatus = z.infer<typeof parseStatusSchema>;

export const resumeIdParamSchema = z.object({
  id: z.string().uuid('Invalid resume ID'),
});
export type ResumeIdParamInput = z.infer<typeof resumeIdParamSchema>;

export const resumeUploadFieldsSchema = z.object({
  title: z.string().max(120).optional(),
  targetRole: z.string().max(120).optional(),
  isPrimary: z.union([z.boolean(), z.enum(['true', 'false', '1', '0'])]).optional(),
});
export type ResumeUploadFieldsInput = z.infer<typeof resumeUploadFieldsSchema>;

export const resumeResponseSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string(),
  fileName: z.string(),
  fileUrl: z.string().nullable(),
  fileKey: z.string(),
  fileSize: z.number().int().nonnegative().nullable(),
  targetRole: z.string().nullable(),
  isPrimary: z.boolean(),
  parseStatus: parseStatusSchema,
  parsedData: z.unknown().nullish(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type ResumeResponse = z.infer<typeof resumeResponseSchema>;
export const resumesListResponseSchema = z.array(resumeResponseSchema);
