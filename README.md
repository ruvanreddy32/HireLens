# HireLens

HireLens is a technical hiring platform that parses resumes and ranks applicants against job requirements. A NestJS API queues resume processing with BullMQ, and FastAPI evaluates candidates across skills, experience, projects, and proof of work. Recruiters can adjust how much each category contributes to the ranking.

## Demo

Run the [local walkthrough](#try-the-workflow) to post a job, submit a PDF resume, and review the resulting evaluation as a recruiter.

## Architecture

![HireLens architecture showing the web app, NestJS API and worker, Redis-backed queue, PostgreSQL, resume storage, and FastAPI](docs/assets/hirelens-architecture.svg)

React calls the NestJS API. The API and its BullMQ worker run in the same NestJS application. Redis backs the job queues, PostgreSQL stores application state and evaluations, and PDFs live in S3 or local storage(if S3 is not configured). A separate FastAPI service parses resumes, scores applications, and reweights saved scores.

## How an application is processed

1. A job seeker applies with a new PDF or a resume they already uploaded. The API saves the application in `PROCESSING` and queues a `score-application` job.
2. The worker reuses a usable saved parse when available. Otherwise it reads the PDF and calls FastAPI to parse it. It then sends the parsed resume and job requirements to FastAPI for scoring.
3. The worker saves the four scores and their evidence, then changes the application to `APPLIED` if it is still in `PROCESSING`.
4. When the recruiter opens **Candidate Review**, the API applies the job's weights to the saved evaluations. Provisional evaluations remain visible for review without a rank.

## Design decisions

- **Queue parsing and scoring.** The API returns the application after saving it and enqueueing the job, so the request can finish while the worker processes the PDF. The UI needs to represent the `PROCESSING` state, and the backend needs a way to retry failures.
- **Replay failed jobs with state checks.** The worker uses exponential backoff and sends terminal failures to a dead-letter queue (DLQ). Admin replay checks the record's current status before requeueing. The worker also checks the status when writing results, so an application withdrawn during processing stays withdrawn.
- **Store scores and calculate ranks on read.** FastAPI reweights the saved category scores when a recruiter opens the ranking. This lets recruiters tune weights without processing the PDFs again, at the cost of a FastAPI call on the ranking read path.

See the [design decisions log](docs/DesignDecisions.md) for more context.

## Run locally

Use Node.js 24, Python 3.10 or newer, and Docker with Compose. Run the following from the repository root unless a command changes directories.

### 1. Install dependencies and start infrastructure

```sh
npm ci
npm run build:contracts
docker compose up -d --wait
```

Create `backend/.env` with the local Compose settings. Choose two distinct values for the JWT secrets.

```dotenv
DATABASE_URL=postgresql://postgres:password@localhost:5433/Hirelens
JWT_SECRET=replace-with-a-local-access-secret
JWT_REFRESH_SECRET=replace-with-a-different-local-refresh-secret
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
ML_SERVICE_URL=http://127.0.0.1:8000
STORAGE_DRIVER=local
```

### 2. Start FastAPI

```sh
python -m venv .venv
```

Activate the virtual environment with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` in Bash. Then run the following in the same terminal.

```sh
python -m pip install -r ml/requirements.txt
python -m uvicorn ml.api.main:app --host 127.0.0.1 --port 8000
```

Open [FastAPI health](http://127.0.0.1:8000/health) and look for `"status": "healthy"`. The [FastAPI reference](http://127.0.0.1:8000/docs) lists the parsing, scoring, and ranking request schemas.

### 3. Start NestJS

In a second terminal, run these commands against the local database.

```sh
cd backend
npx prisma migrate deploy
npx prisma generate
npm run start:dev
```

### 4. Start React

In a third terminal, run this command from the repository root.

```sh
npm run dev --workspace=frontend
```

Open [HireLens locally](http://localhost:5173). The local flow uses disk storage and can run without GitHub OAuth or Groq. To enable Groq-assisted extraction, set `GROQ_API_KEY` in a root `.env` before starting FastAPI.

### Try the workflow

1. Create a recruiter account and publish an active job with a few required skills.
2. Open a private browser window, create a job seeker account, and apply to the job with a PDF resume.
3. Refresh the job seeker's application list until the application leaves `PROCESSING`. Back in the recruiter window, open **Candidate Review** for the job and inspect the evaluation. If a scoring section failed, the evaluation may appear as provisional.

## Tests and benchmarks

From the repository root, with the Node and Python dependencies installed, run the suites below.

```sh
npm run build:contracts
npm run test:contracts
npm run test:backend
python -m pytest
```

Run the frontend ranking tests from the frontend workspace so Vite resolves imports from the frontend root.

```sh
cd frontend
node --test tests/ranking.test.js
```

The [k6 load test guide](tests/k6/README.md) lists the local workloads, commands, and previously recorded results.

