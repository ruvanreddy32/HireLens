# HireLens k6 Load Testing Suite

These scripts exercise the main HireLens APIs and check each workload against the latency thresholds in its script. See the [system architecture](../../ARCHITECTURE.md) for the services involved.

---

## 🎯 Test Scripts & Coverage

| Script | Target Service | Endpoints Tested | Focus Area & SLA Target |
|---|---|---|---|
| [`01_auth_load.js`](./01_auth_load.js) | NestJS Auth | `POST /auth/login` | CPU saturation test under bcrypt (12 rounds) & JWT generation |
| [`02_jobs_read_load.js`](./02_jobs_read_load.js) | NestJS Jobs | `GET /jobs`, `GET /jobs/:id` | High-concurrency database queries & index efficiency (Target P95 < 250ms) |
| [`03_recruiter_pipeline_load.js`](./03_recruiter_pipeline_load.js) | NestJS Recruiter + DLQ | `GET /jobs/recruiter/jobs`, `GET /jobs/:id/applications`, `GET /admin/dlq/stats` | Recruiter cohort ranking fetch & Redis DLQ health monitoring (Target P95 < 300ms) |
| [`04_ml_scoring_load.js`](./04_ml_scoring_load.js) | FastAPI ML Engine | `POST /api/v1/score` | 4-Pillar composite scoring calculation (Target P95 < 350ms) |
| [`05_system_composite_load.js`](./05_system_composite_load.js) | Full Stack Composite | All key routes concurrently | Real-world traffic distribution (60% Seekers, 25% Recruiters, 10% ML, 5% Admin) |

---

## 🚀 How to Run the Tests

Make sure the backend (`localhost:3000`) and ML service (`localhost:8000`) are running:

### Option A: Using NPM scripts (from `backend/`)

```bash
cd backend

# Run the full composite system load test
npm run test:load

# Run individual focused benchmarks
npm run test:load:auth
npm run test:load:jobs
npm run test:load:recruiter
npm run test:load:ml
```

### Option B: Running directly with `k6` CLI (from project root)

```bash
# 1. Job Board High Read Concurrency (30 VUs)
k6 run tests/k6/02_jobs_read_load.js

# 2. Recruiter Candidate Pipeline & DLQ (20 VUs)
k6 run tests/k6/03_recruiter_pipeline_load.js

# 3. FastAPI ML 4-Pillar Scoring Micro-benchmark (20 VUs)
k6 run tests/k6/04_ml_scoring_load.js

# 4. Full System Realistic Mixed Load (35 VUs)
k6 run tests/k6/05_system_composite_load.js
```

---

## 📊 Benchmark Results Summary

Executed on local environment with **35 concurrent Virtual Users**:

| Test Suite | Total Requests | Throughput | Median Latency | P95 Latency | Error Rate | SLA Status |
|---|---|---|---|---|---|---|
| **Jobs Read Traffic** | 2,506 reqs | 93.3 req/s | **6.61 ms** | **16.82 ms** | 0.00% | ✅ **Passed** (Budget: 250ms) |
| **Recruiter Pipeline & DLQ** | 1,734 reqs | 61.1 req/s | **6.50 ms** | **19.53 ms** | 0.00% | ✅ **Passed** (Budget: 300ms) |
| **ML 4-Pillar Scoring Engine** | 2,091 reqs | 83.4 req/s | **8.24 ms** | **38.92 ms** | 0.00% | ✅ **Passed** (Budget: 350ms) |
| **Composite System Load** | 3,133 reqs | 89.3 req/s | **10.50 ms** | **36.13 ms** | 0.00% | ✅ **Passed** (Budget: 400ms) |

---

## 💡 Key Architectural Takeaways

1. **Database & Indexing Excellence**:
   - `GET /jobs` and `GET /jobs/:id` achieved a **P95 of 16.82ms** under 30 concurrent users. The composite indexes on `(status, isActive, createdAt)` and foreign keys prevent table scans.
2. **ML Engine Vector Math Speed**:
   - The ML 4-Pillar scoring engine evaluated **83.4 candidates/second** at **38.92ms P95**, significantly outperforming the 350ms latency target in `ARCHITECTURE.md`.
3. **Authentication Throughput & Bcrypt Considerations**:
   - Bcrypt with 12 salt rounds is intentionally compute-heavy (~400ms CPU time per hash). Under high concurrent login spikes, Node's `UV_THREADPOOL_SIZE` limits concurrent hashes. In high-traffic production, offloading auth or running clustered instances of the NestJS gateway will prevent login spikes from blocking the event loop.
