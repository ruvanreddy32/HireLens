import { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';

export const applicationStatusSchema = z.object({
  status: z.enum(['APPLIED', 'INTERVIEWING', 'SHORTLISTED', 'REJECTED', 'REVIEWING']),
});
export type applicationStatusInput = z.infer<typeof applicationStatusSchema>;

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
  [ApplicationStatus.PROCESSING]: [],
  [ApplicationStatus.APPLIED]: [
    ApplicationStatus.REVIEWING,
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEWING,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.REVIEWING]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEWING,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.SHORTLISTED]: [
    ApplicationStatus.INTERVIEWING,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.INTERVIEWING]: [ApplicationStatus.REJECTED],
  [ApplicationStatus.REJECTED]: [],
  [ApplicationStatus.WITHDRAWN]: [],
};
