# HireLens design decisions

DD01 through DD05 record the original scoring design. See the [current architecture](ARCHITECTURE.md) and [scoring code](../ml/scoring/) for current implementation details.

## DD01: Core Candidate Evaluation Sections & Rationale

* **Domain:** Scoring Engine & Parsing Requirements  

---

### 1. Context & Problem Statement
The platform is built specifically for technical evaluators (Engineering Managers, Tech Leads, and Technical Recruiters). Traditional ATS platforms rely on opaque, black-box scores, raw keyword density, or educational pedigree. Technical teams consistently reject these methods because they fail to capture actual engineering capability and adaptability.

We need a deterministic, transparent evaluation model anchored on explicit sections that reflect how engineering teams actually evaluate technical talent.

---

### 2. Decision
The candidate evaluation model will be anchored strictly on **four core sections**:
1. **Skills**
2. **Experience**
3. **Projects**
4. **Proof of Work**

---

### 3. Detailed Rationale: Why These 4 Were Selected

#### A. Skills
* **What it captures:** Technical baseline compatibility across languages, frameworks, databases, libraries, and cloud infrastructure (combining direct matches and graph-expanded adjacent skills).
* **Why selected:**
  * Establishes immediate baseline alignment with the Job Description (JD).
  * Direct skill matching alone is brittle; graph expansion ensures candidates aren't disqualified over trivial synonym mismatches (e.g., PostgreSQL vs. MySQL/RDBMS).

#### B. Experience
* **What it captures:** Career tenure, role progression, title seniority, and employment stability over time.
* **Why selected:**
  * Technical execution at scale requires time in production environments. Experience gauges whether an engineer has operated at the required level of ownership (Junior vs. Senior vs. Staff).
  * Measures organizational maturity and cross-functional collaboration.

#### C. Projects
* **What it captures:** Architectural scope, system complexity, problem domain, and technical stack applied in concrete engineering solutions.
* **Why selected:**
  * Evaluates **what the candidate has built** and the depth of their engineering thinking.
  * Captures system-level responsibilities (e.g., microservices design, query optimization, high-throughput data pipelines) regardless of whether the source code is public or proprietary.

#### D. Proof of Work
* **What it captures:** Verifiable external evidence of engineering capability (active GitHub/GitLab repositories, deployed live URLs/demos, open-source PRs, technical write-ups, competitive programming, and hackathon wins).
* **Why selected:**
  * Anyone can list buzzwords on a resume; verifiable public artifacts prove hands-on proficiency and self-driven initiative.
  * Provides undeniable evidence of craftsmanship and builder mindset.

---

### 4. Critical Boundary: Separating "Projects" vs. "Proof of Work"
Keeping *Projects* and *Proof of Work* as distinct categories is essential to fairly evaluate two common technical profiles:

1. **The Enterprise Engineer:**
   * Works on massive, high-throughput systems (e.g., banking or healthcare platforms handling millions of requests).
   * Work is strictly proprietary and bound by non-disclosure agreements (NDAs).
   * **Profile:** Strong **Projects** (high architectural scale and complexity), but low/zero **Proof of Work** (no public GitHub repos or live public demos).

2. **The High-Potential Junior / Hacker:**
   * Has limited or no formal corporate employment history.
   * Has built and deployed live apps, published open-source libraries, and maintains an active public code footprint.
   * **Profile:** Low **Experience**, but high **Projects** and high **Proof of Work**.

Separating these categories prevents enterprise engineers from being penalized for closed-source work while allowing self-driven builders and fresh graduates to stand out.

---

### 5. Alternatives Considered & Rejected

#### A. Recency & Tech Stack Depth (Rejected)
* **Description:** Measuring how recently a candidate used a specific technology and calculating the duration of usage in years.
* **Why rejected:**
  1. **Engineers are stack-agnostic:** Strong software engineers routinely pick up unfamiliar languages, frameworks, or tools within 2–3 weeks. Penalizing a top-tier engineer because they worked with Go two years ago rather than last month filters out strong problem solvers in favor of rigid keyword matching.
  2. **Extraction fragility:** Parsing reliable, per-skill date ranges from unstructured resume text (e.g., *"Used Python from 2020-2022 and TypeScript from 2022-present"*) is error-prone and generates high false-negative rates. Overall tenure is already handled cleanly by **Experience**.

#### B. Education & College Pedigree (Rejected)
* **Description:** Scoring university tier, degrees, and GPA.
* **Why rejected:**
  * University prestige correlates weakly with real-world software engineering performance.
  * Many exceptional engineers are self-taught, attended non-traditional bootcamps, or transitioned from other disciplines.
  * Excluding pedigree keeps the evaluation strictly merit-focused on demonstrated ability and tangible output.

---

## DD02: Skill Graph Expansion & Transferable Credit Model

* **Domain:** Scoring Engine — Pillar 1 (Skills)

---

### 1. Context & Problem Statement
Direct string matching in technical recruiting is overly rigid:
* If a Job Description requires **PostgreSQL** and a candidate lists **MySQL**, a naive keyword search scores it as **0% match**.
* In practice, an engineer with deep MySQL production experience can master PostgreSQL in days because both are relational SQL databases sharing foundational concepts (ACID transactions, indexing, query optimization).

Disqualifying qualified candidates over exact keyword mismatches damages hiring pipeline quality. We need a deterministic, calibrated mechanism to award **partial credit for transferable engineering skills**.

---

### 2. Decision
Implement an in-memory **Skill Knowledge Graph** using NetworkX with a **4-Tier Domain Adjacency System** and **BFS Hop-Decay Search**:

1. **Missing Skill Detection:** Candidate skills are first compared directly against JD required skills. Any missing required skills are fed to the Graph Engine.
2. **Graph Expansion:** For each missing skill, Breadth-First Search (BFS) explores neighboring skills up to a max depth of 2 hops.
3. **Hop-Decay Scoring:** Credit decays with each graph hop to ensure only closely related technologies receive meaningful credit:

$$\text{Partial Credit} = \text{Edge Weight} \times (0.5^{\text{hop}})$$

---

### 3. The 4-Tier Adjacency System

| Tier | Edge Weight | Relationship Type | Real Examples |
| :--- | :---: | :--- | :--- |
| **`TIER_DEPENDENCY`** | **0.90** | Framework $\leftrightarrow$ Underlying Language | `FastAPI` $\leftrightarrow$ `Python`<br>`React` $\leftrightarrow$ `JavaScript` |
| **`TIER_SUBSTITUTE`** | **0.85** | Direct 1-to-1 Competitors / Substitutes | `PostgreSQL` $\leftrightarrow$ `MySQL`<br>`PyTorch` $\leftrightarrow$ `TensorFlow` |
| **`TIER_COMPANION`** | **0.65** | Stack layers frequently used together in production | `LangChain` $\leftrightarrow$ `ChromaDB`<br>`Pandas` $\leftrightarrow$ `Scikit-learn` |
| **`TIER_CROSS_DOM`** | **0.25** | Same project, different technical disciplines | `Docker` $\leftrightarrow$ `FastAPI` |

---

### 4. Mathematical Behavior & Credit Examples

* **Hop 1 (Direct Alternative — High Transferability):**
  * Missing: `PostgreSQL` $\rightarrow$ Candidate has: `MySQL`
  * Tier: `TIER_SUBSTITUTE` ($0.85$)
  * Credit: $0.85 \times (0.5^1) = \mathbf{0.425}$ (42.5% credit)
* **Hop 1 (Language Dependency):**
  * Missing: `PyTorch` $\rightarrow$ Candidate has: `Python`
  * Tier: `TIER_DEPENDENCY` ($0.90$)
  * Credit: $0.90 \times (0.5^1) = \mathbf{0.450}$ (45.0% credit)
* **Hop 2 (Distant Relationship — Heavily Decayed):**
  * Missing: `Kubernetes` $\rightarrow$ `PostgreSQL` $\rightarrow$ Candidate has: `MySQL`
  * Credit: $(0.65 \times 0.85) \times (0.5^2) \approx \mathbf{0.053}$ (5.3% credit)
  * *Prevents runaway credit across unrelated engineering domains.*

---

### 5. Why This Beats LLM Prompts or Vector Embeddings
1. **Deterministic & Repeatable:** Same candidate + same JD always yields the identical score. No prompt drift, non-determinism, or LLM hallucinations.
2. **Sub-millisecond Execution (< 2ms):** Traversed purely in memory via NetworkX with zero API latency and zero cost.
3. **100% Auditable for Tech Teams:** Evaluators see the exact path (e.g., `PostgreSQL -> MySQL`), giving hiring teams full confidence in why partial credit was granted.

---

## DD03: Proof of Work Scoring Engine & Recruiter Customization

* **Domain:** Scoring Engine — Pillar 4 (Proof of Work)

---

### 1. Context & Problem Statement
Anyone can list buzzwords on a resume PDF. In engineering hiring, verifiable external artifacts (code repositories, live deployed apps, competitive programming profiles, hackathons) provide the highest signal of hands-on ability.

However, a rigid point system fails across role archetypes:
* Backend and systems engineers rarely have frontend live demos.
* Quant/algorithm roles prioritize LeetCode/Codeforces over web deployments.
* Enterprise closed-source engineers have no public GitHub code under NDA.

We need a Proof of Work engine that evaluates tangible external evidence while giving the recruiter **two levels of control**:
1. **Macro-Level:** Controlling the overall weight of Proof of Work (0%–100%) in the final candidate ranking.
2. **Micro-Level:** Configuring which specific proof categories matter for that particular job opening.

---

### 2. Decision
Implement `proof_of_work_scorer.py` evaluating four orthogonal sub-dimensions (each scored 0.0–100.0):

1. **Code Repositories (`code_repos`):**
   * GitHub / GitLab / Bitbucket profile presence (+40 pts)
   * 1 dedicated project repository (+30 pts)
   * 2+ dedicated project repositories (+60 pts, max 100)
2. **Live Deployments (`live_deployments`):**
   * 1 live deployed web app (+70 pts)
   * 2+ live deployed web apps (+100 pts)
   * Identifies hosting platforms: Vercel, Netlify, Render, Railway, HuggingFace Spaces, Streamlit, etc.
3. **Algorithmic & Problem Solving Proof (`problem_solving`):**
   * LeetCode, Codeforces, HackerRank, CodeChef profile (+80 pts)
   * Kaggle profile (+80 pts; +100 for multiple platforms)
4. **Hackathons & Competitions (`hackathons`):**
   * Recognizes competitive wins, finalists, and hackathons (e.g., Smart India Hackathon, MLH, Kaggle medals, ICPC).
   * 1 competition (+75 pts), 2+ competitions (+100 pts).

---

### 3. Role Presets & Custom Overrides

The engine provides out-of-the-box presets tailored to role archetypes, and allows custom overrides:

| Role Preset | Code Repos | Live Demos | Problem Solving (DSA) | Hackathons | Rationale |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`balanced`** (Default) | **35%** | **30%** | **20%** | **15%** | General full-stack & software engineering roles |
| **`backend`** | **50%** | **0%** | **35%** | **15%** | Does not penalize backend devs for lack of frontend UI demos |
| **`frontend`** | **35%** | **50%** | **0%** | **15%** | Prioritizes shipped interactive UI over competitive DSA |
| **`ml_data`** | **35%** | **15%** | **35%** | **15%** | Values Kaggle, algorithmic data structures, and demo spaces |
| **`custom`** | *Recruiter* | *Recruiter* | *Recruiter* | *Recruiter* | Full granular control per job opening |

The composite score is calculated as:
$$\text{proof\_of\_work\_score} = \frac{\sum_{i=1}^{4} (w_i \cdot S_i)}{\sum_{i=1}^{4} w_i}$$

---

### 4. Rationale & Behavioral Guarantees
* **Graceful Degradation:** A candidate with zero public links (e.g., enterprise developer under NDA) receives `0.0` without crashing. Recruiters dial the macro-level slider down to 0%–5% for these roles so the candidate is evaluated purely on Experience and Projects.
* **Deterministic Execution:** No LLM latency or costs. Link parsing, domain matching, and regex detection run in sub-millisecond time (< 1ms).
* **Auditable Evidence:** The evaluator sees the exact URLs and detected hackathons behind every sub-score.

---

## DD04: Experience Scoring Engine (3-Part Architecture)

* **Domain:** Scoring Engine — Pillar 2 (Experience)

---

### 1. Context & Problem Statement
Evaluating technical experience by simple keyword search or gross years alone is inadequate:
* An engineer with 4 years at a single company who moved from Junior to Senior has demonstrated far higher impact than an engineer who held 5 different jobs in 2 years with no progression.
* Conversely, tracking complex multi-company "career trajectory" introduces subjective ambiguity due to non-standard title inflation across different company tiers.

We need a deterministic, 100% objective model that evaluates experience across **three clean, quantifiable dimensions**:
1. **Tenure Fit:** Matching career duration to role requirements.
2. **Seniority Match:** Calibrating role level (Junior vs. Mid vs. Senior vs. Staff).
3. **Employment Stability:** Gauging retention and tenure consistency.

---

### 2. Decision
Implement `experience_scorer.py` evaluating three orthogonal sub-dimensions (each scored 0.0–100.0):

#### Part 1: Tenure Fit (`tenure_fit`)
* Compares `candidate_data["total_experience_months"]` against JD `target_yoe`.
* **Target met or exceeded:** Candidate months $\ge$ Target months $\rightarrow$ **100 pts**.
* **Target partially met:** Linear scaling based on percentage:
  $$\text{tenure\_fit} = \min\left(100.0, \frac{\text{candidate\_months}}{\text{target\_months}} \times 100.0\right)$$
* **Entry-Level / Fresher Role (`target_yoe = 0`):** 0 to 12 months receives **100 pts**; gracefully handles students and interns without penalizing them for zero corporate tenure.

#### Part 2: Seniority Match (`seniority_fit`)
* Maps candidate title to a 5-tier hierarchy (stored in `resources/experience_scoring_patterns.py`):
  * `Level 0: Intern / Trainee / Apprentice`
  * `Level 1: Junior / Associate / SDE-1 / Graduate`
  * `Level 2: Mid-Level / Software Engineer / SDE-2`
  * `Level 3: Senior / SDE-3 / Lead / Specialist`
  * `Level 4: Staff / Principal / Architect / Director`
* Scored via distance matrix from target level:
  * Exact match: **100 pts**
  * 1 level below (e.g. Mid $\rightarrow$ Senior, promotion candidate): **80 pts**
  * 1 level above (e.g. Staff $\rightarrow$ Senior, slight overqualification): **90 pts**
  * 2 levels below (e.g. Junior $\rightarrow$ Senior): **40 pts**
  * 3+ levels below: **15 pts**

#### Part 3: Employment Stability (`stability`)
* Evaluates average tenure per company:
  * 0 or 1 company: **100 pts** (cannot be classified as a job-hopper).
  * Average tenure $\ge 24$ months: **100 pts** (strong stability).
  * Average tenure $18–24$ months: **85 pts** (healthy tech average).
  * Average tenure $12–18$ months: **70 pts** (moderate).
  * Average tenure $6–12$ months: **45 pts** (short stints).
  * Average tenure $< 6$ months: **20 pts** (rapid hopping).

---

### 3. Recruiter Presets & Custom Overrides

| Role Preset | Tenure Fit | Seniority Match | Stability | Best Used For |
| :--- | :---: | :---: | :---: | :--- |
| **`balanced`** (Default) | **50%** | **30%** | **20%** | Standard mid/senior engineering openings |
| **`tenure_heavy`** | **70%** | **20%** | **10%** | Roles with strict minimum year requirements |
| **`seniority_focus`** | **30%** | **50%** | **20%** | Staff / Tech Lead roles where ownership matters most |
| **`stability_focus`** | **40%** | **20%** | **40%** | Enterprise / Bank environments prioritizing long retention |
| **`custom`** | *Recruiter* | *Recruiter* | *Recruiter* | Full granular control per job opening |

The composite score is calculated as:
$$\text{experience\_score} = \frac{\sum_{i=1}^{3} (w_i \cdot S_i)}{\sum_{i=1}^{3} w_i}$$

---

### 4. Behavioral Guarantees
* **Fresher / Student Friendly:** Students and recent grads applying for entry-level positions (`target_yoe = 0.0`) are awarded full credit (100.0) rather than penalized for having 0 months of corporate tenure.
* **Separation of Concerns:** All title patterns, seniority levels, stability bins, and presets reside strictly in `backend/ml/resources/experience_scoring_patterns.py`.

---

## DD05: Projects Scoring Engine (3-Part Architecture)

* **Domain:** Scoring Engine — Pillar 3 (Projects)

---

### 1. Context & Problem Statement
Projects must be evaluated on **intrinsic engineering substance, complexity, and tech stack alignment**, distinct from external public links (Proof of Work):
* An enterprise engineer who built an internal multi-region distributed system under NDA has zero public GitHub links (Proof of Work = 0), but their Projects score should reflect high-scale architectural excellence.
* Conversely, a student who hosts a 10-line basic to-do list on GitHub should not receive high project marks simply because a URL exists.

We need a deterministic evaluation model that evaluates projects across **three orthogonal dimensions**:
1. **Stack Alignment:** Tech stack applied in real projects vs. JD required skills.
2. **Architectural Complexity:** Depth of system design, concurrency, RAG/ML depth vs. toy tutorial apps.
3. **Quantified Impact & Metrics:** Concrete benchmarks, latency numbers, scale, and performance statistics.

---

### 2. Decision
Implement `project_scorer.py` evaluating three orthogonal sub-dimensions (each scored 0.0–100.0):

#### Part 1: Tech Stack Alignment (`stack_alignment`)
* Matches the project's canonical `tech_stack` against the JD's `required_skills` (80% weight) and `preferred_skills` (20% weight) via `SKILL_ALIAS_MAP`.
* Verifies that the candidate has actively built with the target technologies, rather than merely mentioning them in a skills bullet block.

#### Part 2: Architectural & Engineering Complexity (`complexity`)
* Analyzes project text and tech stack against three complexity domains (defined in `resources/project_scoring_patterns.py`):
  * **Systems & Architecture:** Distributed systems, microservices, async/concurrency, caching, message queues (Kafka, RabbitMQ), load balancing.
  * **Data & ML Depth:** RAG pipelines, dense vector search, rerankers, embeddings, chunking, dimensionality reduction, feature audit, XGBoost/CatBoost, SHAP explainability.
  * **Infrastructure & Production:** Docker, Kubernetes, CI/CD, Terraform, monitoring/observability, cloud deployment.
* **Toy App Penalty:** Automatically discounts generic tutorial apps (e.g., basic to-do list, simple calculator, generic weather app).

#### Part 3: Quantifiable Impact & Metrics (`impact_metrics`)
* Extracts concrete performance statistics and numbers using regex patterns:
  * Accuracy / benchmark metrics (e.g., `MRR of 0.80`, `Recall@3 of 0.73`, `PR-AUC of ~0.47`).
  * Scale and volume indicators (e.g., `~450 features`, `10M+ users`, `5,000 QPS`, `~3% fraud`).
  * Optimization verbs linked with numbers (e.g., `reduced latency by 45%`, `captured ~51% of fraud in top 5%`).

---

### 3. Aggregation via Top-Project Weighted Curve

Instead of a simple flat average across all projects (which unfairly punishes candidates for having smaller secondary projects alongside a flagship project), the engine sorts evaluated projects by composite score and applies a **top-project weighted distribution**:
* **1 Project:** 100%
* **2 Projects:** 65% Top Project + 35% Second Project
* **3+ Projects:** 60% Top Project + 30% Second Project + 10% Third Project

$$\text{projects\_score} = \sum_{i=1}^{N} (\text{rank\_weight}_i \times \text{project\_composite}_i)$$

---

### 4. Recruiter Presets & Custom Overrides

| Role Preset | Stack Alignment | Complexity | Impact & Metrics | Best Used For |
| :--- | :---: | :---: | :---: | :--- |
| **`balanced`** (Default) | **40%** | **35%** | **25%** | Standard technical evaluation |
| **`stack_heavy`** | **60%** | **25%** | **15%** | When hiring for an exact tech stack match |
| **`complexity_focus`** | **25%** | **50%** | **25%** | Deep tech / Systems / R&D roles where problem-solving depth dominates |
| **`metrics_driven`** | **30%** | **30%** | **40%** | Senior/Staff engineers where latency, scale, and business metrics are critical |
| **`custom`** | *Recruiter* | *Recruiter* | *Recruiter* | Full granular control per job opening |

---

### 5. Behavioral Guarantees
* **Cross-Referenced Raw Text:** Scans both structured descriptions and raw project section bullets so no detail or metric is lost.
* **Zero Projects Handling:** Candidates with 0 projects (e.g., legacy enterprise engineers) receive `0.0` safely; recruiters dial the Projects slider down accordingly.
* **Separation of Concerns:** All complexity regexes, metric extractors, toy app patterns, and presets reside strictly in `backend/ml/resources/project_scoring_patterns.py`.

---

## DD06. Reweight saved evaluations when reading a ranking

Recruiters can change weights after applications have already been scored. Save the scores and evidence for each pillar with the application, and save the preset or custom weights on the job. When a recruiter opens the ranking, FastAPI reapplies the weights to the stored scores and NestJS assigns ranks to eligible applications.

This avoids parsing and scoring the same resume again after a weights change. Ranking now depends on FastAPI at read time. Provisional evaluations remain visible for review without a rank. The original knockout design was superseded. The migration preserves legacy knockout evidence before dropping the old columns.

See the [ranking flow](architecture-diagrams.md#recruiter-ranking), [reweighting code](../ml/scoring/ranking.py), and [migration](../backend/prisma/migrations/20261210000100_align_application_schema/migration.sql).

## DD07. Process resumes in a background queue

Store the PDF and enqueue the work so a candidate can submit an application without waiting for parsing and scoring. This adds an intermediate `PROCESSING` state and makes Redis part of the submission flow. If enqueueing fails, the API attempts to clean up the record and any newly uploaded PDF.

See the [application sequence](architecture-diagrams.md#resume-upload-and-application-scoring).

## DD08. Replay terminal failures after checking application state

Retry recoverable errors automatically and record terminal failures for admin review. Before replay, check whether the affected record is still eligible. When the worker saves a result, check that the record is still in `PROCESSING`. These checks keep a replay from reopening a withdrawn application.

PostgreSQL and Redis are updated separately. Replay uses a deterministic queue job ID and checks for that job before attempting to roll back a state change after an enqueue error.

See the [replay sequence](architecture-diagrams.md#retries-and-dead-letter-replay).

## DD09. Use explicit submit (Enter or Search button) for server-side job search

The job board search uses a form submit (pressing **Enter** or clicking the **Search** button, plus a clear button) instead of debounced auto-search on typing.

`GET /jobs` runs a case-insensitive SQL search across `title`, `location`, and `requiredSkills` followed by ML relevance scoring for each job on the returned page. With explicit submission, each search sends exactly one backend request regardless of typing speed, avoiding unnecessary database and ML service load while keeping the interaction predictable.

See [JobBoard.jsx](../frontend/src/pages/jobseeker/JobBoard.jsx) and [jobs.service.ts](../backend/src/jobs/jobs.service.ts).

## DD10. Use client-side filtering for My Applications

The Application Pipeline page (`GET /jobs/applications/me`) fetches all of a job seeker's applications once and filters by stage tab and search text (title, company, location, personal note) on the client.

Unlike the public job board (`GET /jobs`), which spans all active openings and runs ML relevance scoring per page, a single user's application history is small and read-cheap (no ML scoring on read). Client-side filtering keeps tab switching, counts, and note search instant with zero extra backend requests. Revisit and move filtering/pagination server-side only if individual users are expected to accumulate hundreds or thousands of applications.

See [ApplicationsPage.jsx](../frontend/src/pages/jobseeker/ApplicationsPage.jsx) and [jobs.service.ts](../backend/src/jobs/jobs.service.ts).
