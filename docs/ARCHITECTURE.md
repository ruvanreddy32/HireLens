# HireLens architecture

HireLens evaluates resumes against job requirements and gives recruiters the evidence behind each score. This page describes the current MVP. For setup, start with the [README](../README.md). For sequence diagrams and the data model, see the [architecture diagrams](architecture-diagrams.md).

## Services

| Component | Responsibility |
| --- | --- |
| React | Job seeker and recruiter workflows. Sends requests to the NestJS API. |
| NestJS | Authentication, job and application endpoints, resume storage, and admin queue controls. The BullMQ worker runs in the same NestJS application. |
| FastAPI | Parses resumes, scores them against job requirements, and reweights saved scores for recruiter ranking. |
| PostgreSQL and Redis | PostgreSQL stores application state and evaluation evidence. Redis backs the processing and dead-letter queues. |
| PDF storage | Local disk for the walkthrough. S3 can be configured separately. |

The frontend and NestJS share validation schemas through [the contracts workspace](../contracts/src/index.ts). The [local Compose configuration](../docker-compose.yml) starts PostgreSQL and Redis. NestJS and FastAPI run as separate processes.

## From application to evaluation

1. The API accepts a PDF or a saved resume and creates a job application in `PROCESSING`. It enqueues a `score-application` job before returning the application.
2. The worker reuses a usable saved parse when available. Otherwise it reads the PDF from storage and sends it to FastAPI for parsing.
3. FastAPI evaluates skills, experience, projects, and proof of work. The worker saves the scores and evidence and moves the application to `APPLIED` if it is still in `PROCESSING`. This check protects a withdrawal made while the worker was running.
4. A standalone resume follows its own lifecycle. It starts in `PROCESSING` and moves to `COMPLETED` with reusable parsed data or to `FAILED` on terminal failure.

See the [application service](../backend/src/jobs/jobs.service.ts), [resume worker](../backend/src/resumes/resume.processor.ts), and [FastAPI routes](../ml/api/routes.py).

## Retries and dead-letter replay

BullMQ gives recoverable errors up to three total attempts with exponential backoff. An unrecoverable error skips retries. On terminal failure, the worker attempts to write a dead-letter entry and updates the affected record separately. A failed application evaluation returns to `APPLIED` with a saved `scoringError` when the application is still in `PROCESSING`.

The admin API can list dead-letter entries, replay them, or dismiss them. Replay checks the record’s eligibility, sets it to `PROCESSING`, and enqueues a job with a deterministic replay ID. If the queue reports an error, the service looks up that ID before attempting to restore the previous status. Dismissal removes the queue entry and leaves the record’s existing status in place.

See the [DLQ controller](../backend/src/resumes/admin-dlq.controller.ts), [replay service](../backend/src/resumes/dlq.service.ts), and [retry sequence](architecture-diagrams.md#retries-and-dead-letter-replay).

## Recruiter ranking

The job stores the recruiter’s preset or custom weights in `rankingConfig`. When the recruiter opens the ranking, NestJS loads saved evaluations and asks FastAPI to reweight their pillar scores. This reuses the evaluation evidence and adds a FastAPI request to the ranking read path.

Eligible applications with complete evaluations receive a rank. Provisional, pending, failed, unscored, rejected, and withdrawn applications can still appear without a rank. The [ranking implementation](../backend/src/jobs/ranking.ts) defines eligibility and tie-breaking. The [Prisma schema](../backend/prisma/schema.prisma) defines the persisted models.

## Load testing

The [k6 guide](../tests/k6/README.md) describes the workloads and records local benchmark results. Thresholds in the scripts are targets for those workloads.
