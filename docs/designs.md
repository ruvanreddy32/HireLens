# HireLens - Design Brief

## Product

HireLens is an AI-powered recruitment and job application platform.

It connects two types of users:

* Job Seekers
* Recruiters

The product helps job seekers understand how well their resume matches job opportunities and helps recruiters discover and evaluate relevant candidates.

The UI should feel like a **real production SaaS application**, not a student project or an AI-generated template.

---

# 1. Overall Design Direction

Create a modern, professional, minimal B2B SaaS interface.

The visual style should communicate:

* Trust
* Intelligence
* Precision
* Professionalism
* Clarity
* Efficiency

The design should be clean and information-dense without feeling crowded.

Use a restrained visual language.

### Prefer

* Clean layouts
* Strong typography hierarchy
* Neutral backgrounds
* White surfaces
* Subtle borders
* Moderate corner radius
* Small, purposeful shadows
* Clear spacing
* Data-oriented components
* Professional charts and visualizations
* Consistent iconography
* Clear primary actions

### Avoid

* Excessive gradients
* Neon colors
* Excessive glassmorphism
* Excessive shadows
* Huge rounded cards
* Excessive pill-shaped UI
* Decorative AI graphics
* Robot illustrations
* Glowing neural-network imagery
* Excessive animations
* Marketing-website-style hero sections inside the application
* Visually noisy dashboards

The product should look closer to a polished enterprise SaaS product than an AI landing page.

---

# 2. Visual Personality

HireLens should feel:

**Professional + Intelligent + Calm + Data-driven**

It should not feel:

**Playful + Cartoonish + Futuristic + Overly AI-themed**

The interface should make users trust the information presented to them.

---

# 3. Color Direction

Use a neutral-first color palette.

### Primary

Use a professional blue as the main accent.

Suggested primary:

`#2563EB`

### Background

Use a very light neutral background:

`#F8FAFC`

### Surfaces

Use white:

`#FFFFFF`

### Primary text

`#0F172A`

### Secondary text

`#475569`

### Muted text

`#64748B`

### Borders

`#E2E8F0`

### Semantic colors

Success:

`#16A34A`

Warning:

`#D97706`

Error:

`#DC2626`

Information:

`#2563EB`

Do not use color excessively.

The blue accent should primarily indicate interaction, selection, links, and important actions.

---

# 4. Typography

Use a modern sans-serif typeface.

Preferred font:

**Inter**

Use a clear hierarchy:

* Large page titles
* Medium section headings
* Compact card headings
* Highly readable body text
* Small metadata text

Typography should prioritize readability over visual decoration.

Avoid extremely large headings inside application screens.

---

# 5. Layout

Use a desktop-first SaaS application layout.

Primary structure:

```text
┌─────────────────────────────────────────────────────┐
│ Sidebar │ Top Header                               │
│         ├───────────────────────────────────────────┤
│         │                                           │
│         │ Main Content                              │
│         │                                           │
│         │                                           │
│         │                                           │
└─────────────────────────────────────────────────────┘
```

### Sidebar

Approximately 220-240px wide.

Include:

* HireLens logo
* Dashboard
* Resume
* Jobs
* Matches
* Applications
* Profile / Settings

The active navigation item should be visually distinct.

The sidebar should remain visually quiet.

### Main content

Use generous but controlled spacing.

Preferred:

* 24px-32px page padding
* 20px-24px card padding
* 24px-32px section spacing

Do not allow excessive empty space.

---

# 6. Component Style

Use reusable, consistent components.

### Cards

Cards should use:

* White background
* Thin neutral border
* 10px-12px radius
* Minimal shadow or no shadow

Cards should group related information.

Avoid excessive nested cards.

### Buttons

Primary buttons should use the primary blue.

Secondary buttons should use neutral backgrounds and borders.

Destructive actions should use an appropriate error treatment.

Buttons should be compact and professional rather than oversized.

### Inputs

Inputs should have:

* Clear labels
* Consistent height
* Subtle borders
* Visible focus state
* Clear error state

### Badges

Use badges for:

* Application status
* Job status
* Candidate status
* Skill categories

Do not turn ordinary text into badges.

---

# 7. AI Score Design

HireLens relies heavily on AI-generated scores.

Scores must always be presented with context.

Never display a score as if it were an absolute truth.

Instead of:

```text
87%
```

prefer:

```text
87%
Strong Match

Skills       92%
Experience   84%
Education    90%
```

The interface should make the reasoning behind a score discoverable.

---

# 8. Match Score

The Match Score is one of the core HireLens components.

It should visually communicate:

* Overall match
* Skills match
* Experience match
* Education match
* Matched skills
* Missing skills

Example:

```text
┌──────────────────────────────────────┐
│ Overall Match                        │
│                                      │
│              87%                     │
│          Strong Match                │
│                                      │
│ Skills          92%                  │
│ Experience      84%                  │
│ Education       90%                  │
│                                      │
│ Matched Skills                       │
│ Python · React · SQL                 │
│                                      │
│ Missing Skills                       │
│ Docker · Kafka                       │
└──────────────────────────────────────┘
```

Use visual hierarchy rather than decorative graphics.

---

# 9. AI Transparency

Clearly distinguish AI-generated analysis from source information.

For AI-generated sections, use subtle labels such as:

**AI Analysis**

or

**AI Match Analysis**

AI explanations should be accompanied by evidence whenever possible.

For example:

```text
87% Match

Why?

12 of 14 required skills were identified.
The candidate has 3 years of relevant experience.
```

Do not make unsupported claims such as:

> "This candidate is definitely suitable."

The UI should communicate analysis, not pretend the algorithm is an oracle.

---

# 10. Job Seeker Experience

The Job Seeker experience should prioritize:

1. Resume health
2. Recommended jobs
3. Match scores
4. Skill gaps
5. Applications

---

# 11. Job Seeker Dashboard

Create a polished dashboard containing:

### Top metrics

* Resume Score
* Recommended Jobs
* Active Applications
* Average Match Score

### Main sections

* Resume health summary
* Recommended jobs
* Recent applications
* Skill gaps
* Recommended actions

The dashboard should immediately answer:

**"How is my job search going, and what should I do next?"**

---

# 12. Resume Management

Create a clean resume management interface.

Users should be able to:

* Upload a resume
* View existing resumes
* Select an active resume
* Delete a resume
* Start resume analysis

Each resume card should display:

* Resume name
* Upload date
* File type
* Analysis status
* Resume score

---

# 13. Resume Analysis

The resume analysis page should communicate:

* Overall resume score
* Skills analysis
* Experience analysis
* Education analysis
* Formatting analysis
* Keyword analysis
* Recommendations

Use visual hierarchy.

Example structure:

```text
Resume Analysis

┌───────────────┐
│ Overall Score │
│      82       │
└───────────────┘

Skills
Experience
Education
Formatting
Keywords

Recommendations
────────────────
Improve measurable achievements
Add relevant technical skills
Improve keyword coverage
```

Recommendations should be actionable.

---

# 14. Job Search

The job search experience should prioritize scanning and comparison.

Include:

* Search
* Location
* Filters
* Job cards or table
* Match score
* Job metadata

Job cards should show:

* Job title
* Company
* Location
* Experience
* Employment type
* Important skills
* Match score

The match score should be visually prominent but not dominate the job information.

---

# 15. Job Details

The job details page should separate:

### Employer-provided information

* Job title
* Company
* Location
* Description
* Requirements
* Responsibilities
* Experience requirements
* Education requirements

from:

### HireLens analysis

* Match score
* Matched skills
* Missing skills
* Experience comparison
* Education comparison
* Match explanation

Make this distinction visually obvious.

---

# 16. Application Tracking

Applications should have clear statuses:

* Applied
* Under Review
* Shortlisted
* Interview
* Offer
* Rejected
* Withdrawn

Use a timeline or structured status component.

The current status should be visually emphasized.

---

# 17. Recruiter Experience

The recruiter interface should be more information-dense than the job seeker interface.

Prioritize:

* Active jobs
* Applications
* Candidate ranking
* Filters
* Match scores
* Candidate analysis

Recruiters should be able to scan many candidates quickly.

---

# 18. Recruiter Dashboard

Include:

### Key metrics

* Active Jobs
* Total Applications
* Candidates Reviewed
* Shortlisted Candidates

### Main sections

* Recent job postings
* Recent applications
* Candidate pipeline
* Top matching candidates

Use compact data visualizations where useful.

Avoid turning every metric into a giant colorful card.

---

# 19. Job Management

Recruiters should be able to:

* View their jobs
* Create jobs
* Edit jobs
* Activate jobs
* Deactivate jobs
* Delete jobs

Job listings should clearly show:

* Job title
* Status
* Location
* Experience
* Number of applications
* Created date
* Actions

---

# 20. Candidate Ranking

Candidate ranking should use a table-oriented interface.

Suggested columns:

```text
Candidate
Match Score
Skills
Experience
Education
Application Status
Actions
```

Support:

* Search
* Filtering
* Sorting
* Pagination
* Candidate selection

The match score should not be the only information available to recruiters.

---

# 21. Candidate Analysis

Candidate analysis should explain the match.

Include:

### Overall Match

```text
87%
```

### Skills

Matched skills and missing skills.

### Experience

Compare required and candidate experience.

### Education

Compare required and candidate education.

### Resume Evidence

Show relevant information extracted from the candidate's resume.

The design should distinguish:

* Extracted facts
* Computed scores
* AI-generated explanations

---

# 22. Tables

Use tables for recruiter workflows where comparison is important.

Tables should support:

* Sorting
* Filtering
* Pagination
* Row actions
* Status badges

Keep tables compact and readable.

Avoid excessive horizontal scrolling on desktop.

On mobile, transform complex tables into cards or horizontally scrollable sections where appropriate.

---

# 23. Charts

Use charts only when they communicate meaningful information.

Potential charts:

### Job Seeker

* Resume analysis breakdown
* Skill coverage
* Application pipeline
* Match distribution

### Recruiter

* Application funnel
* Candidate match distribution
* Applications per job
* Candidate pipeline

Avoid decorative charts.

---

# 24. Responsive Design

The application must be responsive.

### Desktop

1280px+

Use:

* Persistent sidebar
* Multi-column layouts
* Full tables
* Dense dashboards

### Tablet

768px-1279px

Use:

* Collapsible sidebar
* Adaptive grids
* Reduced spacing
* Responsive tables

### Mobile

Below 768px

Use:

* Collapsible navigation
* Single-column layouts
* Stacked cards
* Simplified tables
* Full-width primary actions

Do not simply shrink desktop components.

Reorganize content for smaller screens.

---

# 25. Loading States

Every asynchronous feature should have a loading state.

Important examples:

* Resume upload
* Resume parsing
* Resume analysis
* Job search
* Match calculation
* Candidate ranking

Prefer skeleton loading for page-level content.

For long AI operations, show meaningful progress information.

Example:

```text
Analyzing resume...

Extracting skills
Analyzing experience
Evaluating job compatibility
Generating recommendations
```

---

# 26. Empty States

Empty states should tell users:

1. What is missing
2. Why it matters
3. What action to take

Example:

```text
No resumes yet

Upload your resume to analyze your profile
and discover relevant job opportunities.

[Upload Resume]
```

Avoid generic "No data found" messages.

---

# 27. Error States

Errors should be clear and actionable.

Example:

```text
Resume analysis failed

We couldn't analyze this resume.
Check the file and try again.

[Try Again]
```

Do not expose technical stack traces to normal users.

---

# 28. Accessibility

The UI should support:

* Keyboard navigation
* Visible focus states
* Semantic HTML
* Accessible labels
* Sufficient color contrast
* Screen-reader-friendly controls
* Clear error messages

Never use color as the only way to communicate meaning.

---

# 29. Interaction Principles

Interactions should be:

* Predictable
* Immediate
* Consistent
* Recoverable

Destructive actions should require confirmation when appropriate.

Long-running operations should communicate progress.

Buttons should clearly indicate when they are:

* Hovered
* Focused
* Active
* Disabled
* Loading

---

# 30. Responsive Component Behavior

Components should adapt rather than simply shrink.

Examples:

### Dashboard cards

Desktop:

```text
4 columns
```

Tablet:

```text
2 columns
```

Mobile:

```text
1 column
```

### Candidate table

Desktop:

```text
Full table
```

Mobile:

```text
Candidate cards
```

### Sidebar

Desktop:

```text
Persistent
```

Mobile:

```text
Collapsible
```

---

# 31. Animation

Use subtle animations only when they improve usability.

Use animation for:

* Loading
* Expanding sections
* Modals
* Navigation
* Score visualization

Avoid decorative animation.

The interface should feel fast even when AI operations are slow.

---

# 32. Component Consistency

All screens must reuse the same:

* Button styles
* Input styles
* Card styles
* Badge styles
* Typography
* Spacing
* Colors
* Icons
* Navigation
* Score components

Do not redesign the same component differently on different screens.

---

# 33. Realistic Data

Use realistic recruitment data in generated designs.

Avoid:

```text
John Doe
Lorem ipsum
Company XYZ
Job Title
123456
```

Prefer realistic examples such as:

```text
Software Engineer
Backend Engineer
Machine Learning Engineer
Data Scientist
Product Designer
```

Use realistic skills:

```text
Python
Java
React
Node.js
NestJS
PostgreSQL
Docker
Redis
Kafka
AWS
```

Use realistic candidate and company information.

---

# 34. Design Priorities

When making design decisions, prioritize in this order:

1. Usability
2. Information hierarchy
3. Readability
4. Consistency
5. Accessibility
6. Visual polish
7. Decoration

Function should always win over decoration.

---

# 35. Stitch Generation Strategy

Generate the application progressively.

Do not attempt to generate every screen at once.

Recommended order:

## Phase 1

Create the application shell:

* Sidebar
* Header
* Navigation
* Global design system

## Phase 2

Create Job Seeker:

* Dashboard
* Resume Management
* Resume Analysis
* Job Search
* Job Details
* Match Analysis
* Applications

## Phase 3

Create Recruiter:

* Dashboard
* Job Management
* Create/Edit Job
* Applications
* Candidate Ranking
* Candidate Analysis

## Phase 4

Generate:

* Loading states
* Empty states
* Error states
* Confirmation dialogs
* Responsive variants

---

# 36. Consistency Rule

Every newly generated screen must look like it belongs to the same HireLens application.

Do not introduce:

* New primary colors
* New typography
* New navigation patterns
* New card styles
* New button styles
* Unrelated visual themes

Reuse the established design language.

---

# 37. Final Design Principle

HireLens should make complex recruitment intelligence easy to understand.

Every major AI feature should answer four questions:

```text
What happened?
      ↓
Why?
      ↓
What does it mean?
      ↓
What can I do next?
```

The interface should expose enough information for users to understand AI-generated scores and recommendations rather than treating the model as an unquestionable authority.

The final product should feel like a **serious AI-powered recruitment platform built by an engineering team**, with a polished SaaS interface and strong information architecture.

---

# 38. Implementation Context

The intended frontend implementation is:

* ReactJS
* Tailwind CSS
* Component-based architecture

The backend is:

* NestJS
* TypeScript
* REST APIs

The application will eventually integrate:

* Resume parsing
* Resume analysis
* Job management
* Semantic resume-job matching
* Skill extraction
* Skill normalization
* Match scoring
* Candidate ranking
* AI-generated explanations

The UI should therefore be designed to accommodate real API-driven data, asynchronous AI processing, loading states, errors, and potentially large datasets.

Do not design the application as a static mockup.

Design it as a real software product.
