# HireLens

HireLens is a technical hiring platform that parses resumes and ranks applicants against job requirements. A NestJS API queues resume processing with BullMQ, and FastAPI evaluates candidates across skills, experience, projects, and proof of work. Recruiters can adjust how much each category contributes to the ranking.

## Design and documentation

- [Product and interface design](docs/designs.md) describes the job seeker and recruiter workflows and how evaluation evidence is presented.
- [Design decisions](docs/DesignDecisions.md) explains the choices behind scoring, background processing, and ranking.
- [System architecture](docs/ARCHITECTURE.md) covers how resumes are processed, where evaluations are stored, and how failed jobs are handled.

![HireLens architecture showing the web app, NestJS API and worker, Redis-backed queue, PostgreSQL, resume storage, and FastAPI](docs/assets/diagrams/hirelens-architecture.svg)

## Run locally

Follow the setup below, then [post a job, submit a resume, and review the evaluation](#try-the-workflow).

You’ll need Node.js 24, Python 3.10 or newer, and Docker with Compose. Start in the repository root. Local setup uses PostgreSQL on `5433`, Redis on `6379`, FastAPI on `8000`, NestJS on `3000`, and Vite on `5173`.

### 1. Install dependencies and start infrastructure

```sh
npm ci
npm run build:contracts
docker compose up -d --wait
```

Create `backend/.env` with the local Compose settings. Replace each JWT placeholder with a distinct local secret.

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

The [FastAPI health endpoint](http://127.0.0.1:8000/health) should return `"status": "healthy"`. The [FastAPI reference](http://127.0.0.1:8000/docs) describes the parsing, scoring, and reweighting endpoints.

### 3. Start NestJS

In a second terminal, start at the repository root. Apply the checked-in migrations to the local database and generate the Prisma client before starting NestJS.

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

Open [HireLens locally](http://localhost:5173). This setup uses disk storage and can run without GitHub OAuth or Groq. To enable Groq-assisted extraction, set `GROQ_API_KEY` in a root `.env` before starting FastAPI.

### Try the workflow

1. Create a recruiter account and publish an active job with a few required skills.
2. Open a private browser window, create a job seeker account, and apply with a text-based PDF resume under 5 MB.
3. Refresh the job seeker's application list until the application leaves `PROCESSING`. Return to the recruiter window and open **Candidate Review** for the job. A complete evaluation can appear in the ranking. A provisional evaluation stays visible for review without a rank.
4. Try a different ranking preset in **Candidate Review**. The ranking uses the saved category scores, so you can change the weights without uploading the resume again.

The walkthrough uses accounts you create in the app. The optional `backend/seed.js` script resets data in the configured database before creating demo records. Use it only with a disposable local database.

### If setup stalls

| Symptom | What to check |
| --- | --- |
| Prisma cannot connect | Run `docker compose ps` from the repository root and check that the host port in `backend/.env` is `5433`. |
| `@hirelens/contracts` cannot be resolved | Run `npm ci` and then `npm run build:contracts` from the repository root. |
| An application stays in `PROCESSING` or scoring fails | Check the NestJS logs, confirm Redis is running with `docker compose ps`, and check the [FastAPI health endpoint](http://127.0.0.1:8000/health). |

## Load testing

The [k6 load test guide](tests/k6/README.md) lists the local workloads, commands, and previously recorded results.

