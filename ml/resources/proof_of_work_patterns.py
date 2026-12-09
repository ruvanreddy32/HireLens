import re

# Code repository domains
CODE_REPO_DOMAINS = (
    "github.com",
    "gitlab.com",
    "bitbucket.org",
)

# Live application and web app hosting domains
LIVE_DEMO_DOMAINS = (
    "vercel.app",
    "netlify.app",
    "render.com",
    "railway.app",
    "fly.dev",
    "herokuapp.com",
    "github.io",
    "pages.dev",
    "streamlit.app",
    "hf.space",
    "huggingface.co/spaces",
    "replit.app",
    "replit.dev",
    "glitch.me",
    "firebaseapp.com",
    "web.app",
    "azurewebsites.net",
    "ngrok-free.app",
    "ngrok.io",
)

# Algorithmic & problem-solving platform domains
COMPETITIVE_DOMAINS = {
    "leetcode.com": "leetcode",
    "codeforces.com": "codeforces",
    "hackerrank.com": "hackerrank",
    "codechef.com": "codechef",
    "kaggle.com": "kaggle",
    "topcoder.com": "topcoder",
    "atcoder.jp": "atcoder",
}

# Hackathon and competition recognition keywords pattern
HACKATHON_KEYWORDS_PATTERN = re.compile(
    r"\b("
    r"smart\s+india\s+hackathon|sih|"
    r"hackathon|hack[\s\-_]?a[\s\-_]?thon|"
    r"mlh|major\s+league\s+hacking|"
    r"ethglobal|devpost|"
    r"kaggle\s+(?:grandmaster|master|expert|medal|competition)|"
    r"codeforces\s+(?:candidate\s+master|master|grandmaster)|"
    r"icpc|acm[\s\-_]icpc|"
    r"winner|finalist|runner[\s\-_]?up|1st\s+place|2nd\s+place|3rd\s+place|"
    r"top\s+\d+%|ranked\s+\d+"
    r")\b",
    re.IGNORECASE,
)

# Standard role presets for proof of work weighting
ROLE_PRESETS: dict[str, dict[str, float]] = {
    "balanced": {
        "code_repos": 0.35,
        "live_deployments": 0.30,
        "problem_solving": 0.20,
        "hackathons": 0.15,
    },
    "backend": {
        "code_repos": 0.50,
        "problem_solving": 0.35,
        "hackathons": 0.15,
        "live_deployments": 0.00,
    },
    "frontend": {
        "live_deployments": 0.50,
        "code_repos": 0.35,
        "hackathons": 0.15,
        "problem_solving": 0.00,
    },
    "ml_data": {
        "code_repos": 0.35,
        "problem_solving": 0.35,
        "live_deployments": 0.15,
        "hackathons": 0.15,
    },
}
