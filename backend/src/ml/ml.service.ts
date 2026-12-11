import {
  Injectable,
  Logger,
  BadGatewayException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  JobDescriptionProfile,
  CandidateScoreResponse,
  ParsedResumeResponse,
  ScoreCandidateOptions,
  RankingBatch,
  RankingConfig,
  RankingInput,
} from './ml.types';
import {
  candidateScoreSchema, candidateScoringSchema, mlErrorSchema, parsedResumeSchema,
  rankingBatchSchema, readRankingConfig,
} from './ml.types';

@Injectable()
export class MlService {
  private readonly logger = new Logger(MlService.name);
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = process.env.ML_SERVICE_URL ||"http://127.0.0.1:8000";
  }

  async reweightCandidates(
    config: RankingConfig, hasSkillRequirements: boolean, items: RankingInput[],
  ): Promise<RankingBatch> {
    const response = await this.sendRequest('/api/v1/reweight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...this.toMlWeights(config),
        has_skill_requirements: hasSkillRequirements,
        items,
      }),
    });
    const batch = rankingBatchSchema.safeParse(response);
    if (!batch.success || batch.data.items.length !== items.length) {
      throw new BadGatewayException('ML service returned an invalid ranking response');
    }
    return batch.data;
  }

  private toMlWeights(config: RankingConfig): ScoreCandidateOptions {
    return config.preset === 'custom' ? { macro_weights: config.weights } : { preset: config.preset };
  }

  // Upload and parse resume PDF into structured candidate profile
  async parseResume(fileBuffer: Buffer, fileName: string): Promise<ParsedResumeResponse> {
    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(fileBuffer)], { type: 'application/pdf' }), fileName);
    const parsed = parsedResumeSchema.safeParse(await this.sendRequest('/api/v1/parse-resume', {
      method: 'POST',
      body: formData,
    }));
    if (!parsed.success) {
      throw new BadGatewayException('ML service returned an invalid parse response');
    }
    return parsed.data;
  }

  // Score candidate profile against a job description profile
  async scoreCandidate(
    candidateData: unknown,
    jdProfile: JobDescriptionProfile,
    options: ScoreCandidateOptions = {},
  ): Promise<CandidateScoreResponse> {
    const candidate = candidateScoringSchema.safeParse(candidateData);
    if (!candidate.success) {
      throw new UnprocessableEntityException('Saved resume data cannot be scored');
    }
    const { skills_block_raw, projects_raw, ...scoringData } = candidate.data;
    const needsProjectText = !!scoringData.projects?.length || !scoringData.section_status;
    const response = await this.sendRequest('/api/v1/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidate_data: {
          ...scoringData,
          skills_block_raw: scoringData.skills?.length ? undefined : skills_block_raw,
          projects_raw: needsProjectText ? projects_raw : undefined,
        },
        jd_profile: jdProfile,
        ...options,
      }),
    });
    const evaluation = candidateScoreSchema.safeParse(response);
    if (!evaluation.success) {
      throw new BadGatewayException('ML service returned an invalid scoring response');
    }
    return evaluation.data;
  }

  // Convert Prisma Job record to JobDescriptionProfile expected by ML service
  jobToJdProfile(job: {
    title: string;
    requiredSkills?: string[];
    preferredSkills?: string[];
    minExperience?: number;
    maxExperience?: number | null;
    rankingConfig?: unknown;
  }): JobDescriptionProfile {
    const minExp = job.minExperience ?? 0;
    const maxExp = job.maxExperience;
    const weights = this.toMlWeights(readRankingConfig(job.rankingConfig));
    return {
      title: job.title,
      required_skills: job.requiredSkills || [],
      preferred_skills: job.preferredSkills || [],
      target_yoe: minExp,
      // Legacy jobs could save an invalid range. Continue to apply their minimum.
      max_yoe: maxExp != null && maxExp >= minExp ? maxExp : undefined,
      role_preset: weights.preset ?? undefined,
      macro_weights: weights.macro_weights,
    };
  }

  private async sendRequest(
    endpoint: string,
    init: RequestInit,
  ): Promise<unknown> {
    const url = `${this.baseUrl}${endpoint}`;
    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        this.logger.warn(`ML service returned HTTP ${response.status} for ${endpoint}`);
        if (response.status === 422) {
          const failure = mlErrorSchema.safeParse(await response.json().catch(() => null));
          if (failure.success && failure.data.detail.code === 'RESUME_UNREADABLE') {
            throw new UnprocessableEntityException('The résumé PDF could not be read');
          }
          if (failure.success && failure.data.detail.code === 'INVALID_REQUEST') {
            throw new UnprocessableEntityException('ML could not process the supplied data');
          }
          throw new BadGatewayException('ML service returned an invalid error response');
        }
        throw new BadGatewayException('ML service request failed');
      }

      return await response.json();
    } catch (err: any) {
      if (err instanceof UnprocessableEntityException || err instanceof BadGatewayException) {
        throw err;
      }
      this.logger.error(`Failed to connect to ML Service at ${url}: ${err.message}`);
      throw new BadGatewayException(`ML Service is unreachable at ${this.baseUrl}`);
    }
  }
}

