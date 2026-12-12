# GitHub Proof-of-Work Challenges

## Challenge 1: The "Enterprise Engineer" Bias (Most Important)

**The Issue.** Senior and staff engineers at companies like Stripe, Google, or banks write enterprise code in private corporate repositories under strict NDAs. Their personal GitHub is often empty or dormant.

**The Risk.** If your scoring engine heavily penalizes candidates with empty GitHubs, you will accidentally downgrade your best senior applicants.

**The Solution.**

- Proof of Work must be an additive booster, never a mandatory penalty.
- Your architecture already solves this with macro role presets in `composite_scoring_patterns.py`:
  - For `enterprise_staff`: Proof of Work is weighted at only 5% (experience weighted at 45%).
  - For `early_career_hacker`: Proof of Work is weighted at 35% (where public code is the primary signal).

## Challenge 2: The "Fork & Clone" Gaming Problem

**The Issue.** A candidate can fork 50 popular repositories (e.g. Linux, PyTorch, React) or clone someone else's open-source project and push it under their name.

**The Solution.**

- When querying the GitHub API (`/user/repos`), filter strictly for `fork: false`.
- Exclude repositories where the candidate is not the primary author of the commit history.

## Challenge 3: GitHub API Rate Limits & Ingestion Latency

**The Issue.**

- An authenticated GitHub OAuth token gives 5,000 requests/hour.
- If a candidate has 40 repositories, inspecting the language breakdown, commits, and stargazers for each repo requires multiple HTTP calls. Doing this synchronously during user login or application submission will cause timeouts.

**The Solution.**

- Run the GitHub telemetry ingestion asynchronously inside a BullMQ worker (similar to `resume.processor.ts`).
- Cache the computed telemetry summary inside a JSON field on the User or Resume Prisma model.
- Refresh the metrics at most once every 24 hours.



## Challenge 4: Token Security & Revocation

**The Issue.** Storing long-lived GitHub access tokens in your database creates a security risk if the database is ever compromised, and users can revoke OAuth access from GitHub settings at any time.

**The Solution.**

- Ephemeral Token Pattern: Use the access token immediately upon callback to harvest the public telemetry snapshot, save the verified metrics to the database, and immediately discard or encrypt the access token.
- You do not need long-lived access to public data. A candidate can simply click "Re-sync" if they want to update their metrics.

## GitHub OAuth Design Decisions

### 1. Why use the Authorization Code Flow instead of passing tokens to the frontend?

In OAuth 2.0, there are two ways to get a token:

- Implicit Flow (Insecure): GitHub sends the access token directly to the browser URL hash (`#access_token=...`). Any malicious browser extension, browser history log, or referrer header can steal this token.
- Authorization Code Flow (What we are building): GitHub gives the browser a short-lived, single-use code (useless by itself). The backend exchanges this code alongside the private `GITHUB_CLIENT_SECRET` via a direct server-to-server TLS connection. The client secret is never exposed to the public browser.

### 2. Why use a signed JWT for the state parameter?

In classic OAuth, backends store a random session string in Redis or cookies to verify the callback.

By using `this.jwtService.signAsync({ userId, purpose: "github_oauth" }, { expiresIn: "10m" })`, the backend remains completely stateless.

When GitHub returns the state in the callback, verifying the signature cryptographically proves two things:

- The request was not tampered with (preventing Login CSRF attacks).
- The callback maps to the authenticated `userId` who started the flow, preventing another user from intercepting the callback.

### 3. Why the Ephemeral Token Pattern (discarding the access token)?

- Least Privilege: HireLens only needs to verify the candidate's public engineering proof-of-work at a point in time. It does not need persistent read/write access to their private account.
- Minimizing Attack Surface (Blast Radius): If your database were ever compromised, storing long-lived third-party OAuth tokens in plain text gives attackers access to candidates' GitHub accounts. By computing the telemetry snapshot during the callback and discarding the `accessToken`, you eliminate this security liability entirely.

### 4. Why use the Bearer token for repository queries?

Unauthenticated GitHub API calls are limited to 60 requests per hour per IP. A single office network, VPN, or cloud server IP will quickly exhaust this limit and start throwing 403 Forbidden.

Using `Authorization: Bearer <accessToken>` raises the rate limit to 5,000 requests per hour per user, ensuring the verification process never hits a rate limit wall during normal candidate onboarding.

### 5. Why query `api.github.com/user` before storing anything?

If the system accepted a username string directly from the frontend (e.g. `POST /verify { username: "torvalds" }`), any candidate could claim another developer's work. Calling `/user` with the Bearer token returns the cryptographically verified identity of the person who just logged into GitHub on their browser.

### 6. Why check for database collisions (Account Uniqueness)?

Without checking if `userData.login` or `userData.id` already exists in PostgreSQL on another user record, two different candidate accounts in HireLens could link the same GitHub profile. The collision check guarantees a 1-to-1 relationship between a GitHub identity and a HireLens candidate.

### 7. Why filter `repo.fork === false`?

Candidates often fork popular repositories (like React, Kubernetes, or VS Code) to read code or submit a minor PR. If you count forks:

- Their star count would falsely include the 200,000 stars of React.
- Their language breakdown would be completely skewed by code they did not author.

Filtering `!repo.fork` guarantees that the proof-of-work telemetry represents original code authored by the candidate.

### 8. Why fail loudly instead of defaulting to empty arrays on error?

If the repository fetch fails due to a network glitch or temporary GitHub outage, silently setting `repos = []` would save a telemetry profile with 0 original repos, 0 stars, and 0 languages. Failing loudly with `BadGatewayException` tells the candidate to retry rather than corrupting their candidate score.
