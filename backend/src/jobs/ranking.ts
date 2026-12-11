import { ApplicationStatus, type Prisma } from '@prisma/client';
import { z } from 'zod';
import { scores, scoringSection, type RankingBatch, type RankingInput } from '../ml/ml.types';

const savedEvaluation = z.object({
  pillar_scores: scores,
  evaluation_status: z.enum(['complete', 'provisional']).optional(),
  failed_sections: z.array(scoringSection).optional(),
  failed_scoring_sections: z.array(scoringSection).optional(),
});
const savedInfo = z.object({
  evaluation: z.unknown().optional(),
  scoringError: z.string().optional(),
  section_status: z.record(z.string(), z.string()).optional(),
});

type Application = {
  id: string;
  createdAt: Date;
  status: ApplicationStatus;
  parsedInfo: Prisma.JsonValue;
};
type Unscored = 'pending' | 'failed' | 'unscored';

export function rankingInput(application: Application): RankingInput | Unscored {
  if (application.status === ApplicationStatus.PROCESSING) return 'pending';

  const info = savedInfo.safeParse(application.parsedInfo);
  if (!info.success) return 'unscored';
  if (info.data.scoringError) return 'failed';
  const evaluation = savedEvaluation.safeParse(info.data.evaluation);
  if (!evaluation.success) return 'unscored';

  const failures = new Set([
    ...(evaluation.data.failed_scoring_sections ?? []),
    ...(evaluation.data.failed_sections ?? []),
  ]);
  for (const key of scoringSection.options) {
    if (info.data.section_status?.[key] === 'failed') failures.add(key);
  }
  if (evaluation.data.evaluation_status === 'provisional' && !failures.size) return 'unscored';
  return { pillar_scores: evaluation.data.pillar_scores, failed_scoring_sections: [...failures] };
}

export function orderApplications(
  applications: Application[],
  inputs: (RankingInput | Unscored)[],
  evaluations: RankingBatch['items'],
) {
  let itemIndex = 0;
  const rows = applications.map((application, index) => {
    const input = inputs[index];
    const item = typeof input === 'string' ? null : evaluations[itemIndex++];
    const isComplete = item?.evaluation_status === 'complete';
    const eligible = isComplete &&
      application.status !== ApplicationStatus.REJECTED &&
      application.status !== ApplicationStatus.WITHDRAWN;
    return {
      createdAt: application.createdAt.getTime(),
      sortScore: eligible ? item.sort_score : null,
      applicationId: application.id,
      evaluationStatus: item?.evaluation_status ?? (input as Unscored),
      failedSections: item?.failed_sections ?? [],
      matchScore: isComplete ? item.match_score : null,
      tier: isComplete ? item.tier : null,
      recommendation: item?.recommendation ?? null,
    };
  });
  rows.sort((a, b) => {
    const scoreOrder = (b.sortScore ?? -1) - (a.sortScore ?? -1);
    return scoreOrder || a.createdAt - b.createdAt || a.applicationId.localeCompare(b.applicationId);
  });
  let rank = 0;
  return rows.map(({ createdAt: _createdAt, sortScore, ...row }) => ({
    ...row, rank: sortScore === null ? null : ++rank,
  }));
}
