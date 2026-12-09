import re

# Section header patterns: (compiled_regex, section_key)
SECTION_PATTERNS = [
    # Skills / Technologies
    (re.compile(
        r"^\s*(?:technical\s+)?(?:skills|technologies|tools|competencies|"
        r"tech\s+stack|core\s+competencies|areas\s+of\s+expertise|"
        r"proficiencies|programming\s+languages|languages\s*(?:&|and)\s*(?:tools|frameworks)|"
        r"frameworks\s*(?:&|and)\s*libraries|software|"
        r"technical\s+proficiency|technical\s+expertise)\s*:?\s*$",
        re.IGNORECASE
    ), "skills"),

    # Experience / Work History
    (re.compile(
        r"^\s*(?:professional\s+)?(?:experience|work\s+(?:history|experience)|"
        r"employment(?:\s+history)?|career\s+(?:history|summary)|"
        r"professional\s+background|relevant\s+experience|"
        r"work\s+&\s+leadership\s+experience|"
        r"professional\s+experience)\s*:?\s*$",
        re.IGNORECASE
    ), "experience"),

    # Education
    (re.compile(
        r"^\s*(?:education|academic\s+(?:background|qualifications|history)|"
        r"degrees?|qualifications|educational\s+background|"
        r"academic\s+credentials)\s*:?\s*$",
        re.IGNORECASE
    ), "education"),

    # Education & Projects (Combined header)
    (re.compile(
        r"^\s*(?:education\s*(?:&|and|\/)\s*(?:academic\s+)?projects?|"
        r"(?:academic\s+)?projects?\s*(?:&|and|\/)\s*education)\s*:?\s*$",
        re.IGNORECASE
    ), "education_projects"),

    # Projects / Portfolio
    (re.compile(
        r"^\s*(?:projects?|portfolio|personal\s+projects?|"
        r"academic\s+projects?|side\s+projects?|"
        r"key\s+projects?|notable\s+projects?|"
        r"capstone\s+projects?)\s*:?\s*$",
        re.IGNORECASE
    ), "projects"),

    # Hackathons / Achievements / Awards
    (re.compile(
        r"^\s*(?:hackathons?(?:\s*(?:\&|and)\s*achievements?)?|"
        r"achievements?(?:\s*(?:\&|and)\s*awards?)?|"
        r"awards?(?:\s*(?:\&|and)\s*achievements?)?|"
        r"honors?\s*(?:\&|and)\s*awards?|"
        r"extracurricular\s+activities?|"
        r"activities?\s*(?:\&|and)\s*achievements?)\s*:?\s*$",
        re.IGNORECASE
    ), "achievements"),

    # Certifications
    (re.compile(
        r"^\s*(?:certifications?|licenses?\s*(?:\&|and)\s*certifications?|"
        r"professional\s+certifications?|credentials?)\s*:?\s*$",
        re.IGNORECASE
    ), "education"),

    # Summary / Profile
    (re.compile(
        r"^\s*(?:summary|objective|professional\s+summary|"
        r"career\s+objective|about\s+me|profile|"
        r"personal\s+statement)\s*:?\s*$",
        re.IGNORECASE
    ), "summary"),
]

# Contact info patterns
EMAIL_PATTERN = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_PATTERN = re.compile(
    r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}"
)
LINKEDIN_PATTERN = re.compile(r"linkedin\.com/in/[\w-]+", re.IGNORECASE)
GITHUB_PATTERN = re.compile(r"github\.com/[\w-]+", re.IGNORECASE)
URL_PATTERN = re.compile(r"https?://[^\s]+")

# Keyword sets used for fallback orphan section classification
SKILLS_KEYWORDS = {
    "python", "java", "javascript", "typescript", "c++", "c#", "ruby", "go",
    "rust", "php", "swift", "kotlin", "scala", "r", "sql", "html", "css",
    "react", "angular", "vue", "node", "django", "flask", "fastapi", "spring",
    "docker", "kubernetes", "aws", "gcp", "azure", "terraform", "jenkins",
    "git", "linux", "mongodb", "postgresql", "mysql", "redis", "kafka",
    "pytorch", "tensorflow", "pandas", "numpy", "scikit-learn", "spark",
    "hadoop", "airflow", "elasticsearch", "graphql", "rest", "api",
    "microservices", "ci/cd", "agile", "scrum", "jira",
}

EXPERIENCE_KEYWORDS = {
    "developed", "implemented", "designed", "built", "managed", "led",
    "created", "deployed", "optimized", "improved", "reduced", "increased",
    "architected", "maintained", "collaborated", "delivered", "integrated",
    "automated", "migrated", "spearheaded", "oversaw", "mentored",
    "engineer", "developer", "manager", "analyst", "consultant", "intern",
    "senior", "junior", "lead", "director", "vp", "head",
    "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct",
    "nov", "dec", "january", "february", "march", "april", "june", "july",
    "august", "september", "october", "november", "december",
    "present", "current",
}

EDUCATION_KEYWORDS = {
    "bachelor", "master", "phd", "ph.d", "doctorate", "diploma", "degree",
    "university", "college", "institute", "school", "gpa", "cgpa",
    "graduated", "graduation", "coursework", "thesis", "dissertation",
    "b.s.", "b.a.", "m.s.", "m.a.", "b.tech", "m.tech", "b.e.", "m.e.",
    "bsc", "msc", "mba", "b.sc", "m.sc",
    "certification", "certified", "certificate", "credential",
    "project", "portfolio", "capstone", "hackathon",
}

# Simple keyword sets for uppercase fallback detection
SECTION_KEYWORD_TRIGGERS = {
    "skills": {"skill", "technolog", "tool", "competenc", "proficienc", "stack"},
    "experience": {"experience", "employment", "work", "career", "history"},
    "education": {"education", "academic", "degree", "certif", "credential"},
    "projects": {"project", "portfolio", "capstone", "github"},
    "achievements": {"hackathon", "achievement", "award", "honor", "extracurricular"},
    "summary": {"summary", "objective", "about", "profile"},
}

# Patterns for splitting education and projects
PROJECT_SUBHEADER_RE = re.compile(
    r"^\s*(?:academic\s+|key\s+|selected\s+|course(?:work)?\s+|notable\s+|personal\s+)?projects?\s*:?\s*$",
    re.IGNORECASE,
)

