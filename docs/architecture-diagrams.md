# HireLens Architecture Diagrams

## System overview

React calls the NestJS API. The BullMQ worker is registered in the same NestJS application as the API. FastAPI runs as a separate service. The local Compose file starts PostgreSQL and Redis.

```mermaid
flowchart LR
    users["Job seekers and recruiters"] --> web["React web app"]
    web -->|REST with JWT on protected routes| api
    admin["Administrator"] -->|Admin DLQ endpoints| api
    contracts["Shared Zod contracts"] -.-> web
    contracts -.-> api

    subgraph nest["NestJS application"]
        api["REST API<br/>Auth, jobs, resumes, admin"]
        worker["BullMQ resume worker"]
    end

    subgraph redis["Redis"]
        queue["Processing queue"]
        dlq["Dead-letter queue"]
    end

    api -->|Enqueue or replay jobs| queue
    queue -->|Dispatch jobs| worker
    worker -->|Record terminal failures| dlq
    api -->|Inspect and manage| dlq
    api -->|Read and write via Prisma| db[("PostgreSQL")]
    worker -->|Read inputs and persist results| db
    api -->|Store and serve PDFs| files["S3 or local filesystem"]
    worker -->|Read PDFs| files
    api -->|Relevance scoring and ranking| ml["FastAPI<br/>Parse, score, reweight"]
    worker -->|Parse and score| ml
    api -->|Optional OAuth and profile sync| github["GitHub"]
    ml -.->|Optional extraction and layout assistance| groq["Groq"]
```

See [`AppModule`](../backend/src/app.module.ts), [`ResumesModule`](../backend/src/resumes/resumes.module.ts), [`StorageService`](../backend/src/storage/storage.service.ts), the [FastAPI routes](../ml/api/routes.py), and [Compose](../docker-compose.yml).

## Resume upload and application scoring

The API returns a record in `PROCESSING` after enqueueing. Standalone uploads save reusable parsed data. Applications evaluate that data against a specific job and store the resulting evidence on the application.

```mermaid
sequenceDiagram
    actor Seeker as Job seeker
    participant API as NestJS API
    participant Files as PDF storage
    participant DB as PostgreSQL
    participant Q as BullMQ queue
    participant W as Resume worker
    participant ML as FastAPI

    alt Upload a reusable resume
        Seeker->>API: POST /resumes/upload with PDF
        API->>Files: Store PDF
        API->>DB: Create Resume in PROCESSING
        API->>Q: Enqueue parse-resume
        API-->>Seeker: Return resume record
        Q->>W: Dispatch parse-resume
        W->>Files: Read PDF
        W->>ML: POST /api/v1/parse-resume
        ML-->>W: Parsed resume and section status
        W->>DB: Save parsed data and mark COMPLETED if still PROCESSING
    else Apply to a job
        Seeker->>API: POST /jobs/{jobId}/apply with resume ID or PDF
        opt Fresh PDF supplied
            API->>Files: Store PDF
        end
        API->>DB: Create JobApplication in PROCESSING
        API->>Q: Enqueue score-application
        API-->>Seeker: Return application record
        Q->>W: Dispatch score-application
        W->>DB: Load application, job and linked resume if present
        opt Application is still PROCESSING
            opt Saved parse is missing or unusable
                W->>Files: Read PDF
                W->>ML: POST /api/v1/parse-resume
                ML-->>W: Parsed resume and section status
            end
            W->>ML: POST /api/v1/score with parsed resume and job profile
            ML-->>W: Pillar scores and evaluation evidence
            W->>DB: Save evaluation and set APPLIED if still PROCESSING
        end
    end
```

If FastAPI rejects saved data with HTTP 422 during score-only processing, the worker reads and parses the PDF before scoring again. If the initial enqueue fails, the API attempts to remove the new record and any newly uploaded file.

See [`ResumesService`](../backend/src/resumes/resumes.service.ts), [`JobsService`](../backend/src/jobs/jobs.service.ts), and [`ResumeProcessor`](../backend/src/resumes/resume.processor.ts).

## Retries and dead-letter replay

New jobs use up to three total attempts with exponential backoff. Errors marked unrecoverable skip automatic retries. The terminal failure handler attempts to record the job in the dead-letter queue and update PostgreSQL independently.

```mermaid
flowchart TD
    failed["Worker attempt fails"] --> eligible{"Recoverable and attempts left?"}
    eligible -->|Yes| retry["BullMQ schedules a retry with backoff"]
    eligible -->|No| terminal["Handle terminal failure"]
    terminal --> letter["Try to write a dead-letter entry"]
    terminal --> state["Update record if still PROCESSING<br/>Resume to FAILED or application to APPLIED with scoringError"]

    letter -.->|Entry available to admin| request["POST /admin/dlq/{jobId}/retry"]
    request --> exists{"Replay ID already in processing queue?"}
    exists -->|Yes| remove["Remove the dead-letter entry"]
    exists -->|No| prepare["Check replay eligibility and set record to PROCESSING"]
    prepare -->|Ineligible or record changed| reject["Reject replay"]
    prepare -->|Eligible| add["Enqueue using a replay ID derived from the dead-letter ID"]
    add -->|Acknowledged| remove
    add -->|Enqueue reports error| confirm{"Replay job found on lookup?"}
    confirm -->|Yes| remove
    confirm -->|No| rollback["Attempt to restore prior status and keep the dead-letter entry"]
```

An application replay requires `APPLIED` with a saved `scoringError`. Conditional updates protect against overwriting a status that changed while scoring or preparing replay.

See the [BullMQ defaults](../backend/src/app.module.ts), the [failure handler](../backend/src/resumes/resume.processor.ts), and [`DlqService`](../backend/src/resumes/dlq.service.ts).

## Recruiter ranking

The recruiter’s ranking settings are stored on the job. Changing weights recomputes ranks from saved pillar scores, so the original parsing and scoring pipeline stays out of this read path.

```mermaid
sequenceDiagram
    actor Recruiter
    participant API as NestJS Jobs API
    participant DB as PostgreSQL
    participant ML as FastAPI

    opt Recruiter changes the ranking settings
        Recruiter->>API: PUT /jobs/{jobId} with rankingConfig
        API->>DB: Verify ownership and save rankingConfig
        API-->>Recruiter: Updated job
    end

    Recruiter->>API: GET /jobs/{jobId}/ranking
    API->>DB: Verify ownership and load settings and saved evaluations
    API->>ML: POST /api/v1/reweight with usable saved scores and failure metadata
    ML-->>API: Effective weights and evaluation results
    API->>API: Sort eligible applications and assign ranks
    API-->>Recruiter: Candidate rows, ranks and effective weights
```

An application needs a complete evaluation and an eligible status to receive a rank. Provisional, pending, failed, unscored, rejected, and withdrawn rows can still appear without a rank.

See [`JobsService`](../backend/src/jobs/jobs.service.ts), [ranking eligibility and ordering](../backend/src/jobs/ranking.ts), and [FastAPI reweighting](../ml/api/routes.py).

## Core data model

The database enforces one application per job and applicant. `resumeId` is optional because an applicant can upload a PDF directly when applying. The application keeps its own parsed evidence and pillar scores.

```mermaid
erDiagram
    USER ||--o{ JOB : recruits_for
    USER ||--o{ RESUME : owns
    USER ||--o{ JOB_APPLICATION : submits
    USER ||--o{ APPLICATION_NOTE : writes
    JOB ||--o{ JOB_APPLICATION : receives
    RESUME o|--o{ JOB_APPLICATION : is_linked_from
    JOB_APPLICATION ||--o{ APPLICATION_NOTE : has

    USER {
        string id PK
        string email UK
        enum role
        json githubProfile
    }
    JOB {
        string id PK
        string recruiterId FK
        enum status
        json rankingConfig
    }
    RESUME {
        string id PK
        string userId FK
        string fileKey
        string parseStatus
        json parsedData
    }
    JOB_APPLICATION {
        string id PK
        string jobId FK
        string applicantId FK
        string resumeId FK
        enum status
        json parsedInfo
    }
    APPLICATION_NOTE {
        string id PK
        string applicationId FK
        string authorId FK
        string noteText
    }
```

The diagram shows selected fields from the [Prisma schema](../backend/prisma/schema.prisma).
