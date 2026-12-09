import re

# Seniority hierarchy patterns (ordered by evaluation priority)
SENIORITY_PATTERNS: list[tuple[int, str, re.Pattern]] = [
    # Level 4: Staff / Principal / Architect / Leadership
    (
        4,
        "staff_principal",
        re.compile(
            r"\b("
            r"principal|distinguished|fellow|"
            r"architect|solutions\s+architect|system\s+architect|"
            r"staff|staff\s+engineer|staff\s+developer|"
            r"director|vp|vice\s+president|head\s+of|"
            r"chief|cto|cio|ciso|ceo|coo|"
            r"founder|co-?founder"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    # Level 3: Senior / Lead / Specialist
    (
        3,
        "senior",
        re.compile(
            r"\b("
            r"senior|sr\.?|"
            r"lead|tech\s+lead|team\s+lead|technical\s+lead|"
            r"sde\s*[-_]?\s*3|swe\s*[-_]?\s*3|software\s*engineer\s*3|software\s*engineer\s*iii|"
            r"specialist|expert"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    # Level 1: Junior / Associate / Entry-Level
    (
        1,
        "junior",
        re.compile(
            r"\b("
            r"junior|jr\.?|associate|"
            r"entry\s*level|fresh|graduate|grad|"
            r"sde\s*[-_]?\s*1|swe\s*[-_]?\s*1|software\s*engineer\s*1|software\s*engineer\s*i"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    # Level 0: Intern / Trainee / Apprentice
    (
        0,
        "intern",
        re.compile(
            r"\b("
            r"intern|internship|trainee|apprentice|fellow|student|co-?op"
            r")\b",
            re.IGNORECASE,
        ),
    ),
    # Level 2: Mid-Level (default for titles without explicit modifiers)
    (
        2,
        "mid",
        re.compile(
            r"\b("
            r"mid|mid\s*level|"
            r"sde\s*[-_]?\s*2|swe\s*[-_]?\s*2|software\s*engineer\s*2|software\s*engineer\s*ii|"
            r"engineer|developer|programmer|analyst|consultant"
            r")\b",
            re.IGNORECASE,
        ),
    ),
]

SENIORITY_NAME_TO_LEVEL: dict[str, int] = {
    "intern": 0,
    "trainee": 0,
    "fresher": 0,
    "entry": 1,
    "junior": 1,
    "associate": 1,
    "mid": 2,
    "mid_level": 2,
    "intermediate": 2,
    "senior": 3,
    "lead": 3,
    "tech_lead": 3,
    "staff": 4,
    "principal": 4,
    "architect": 4,
    "director": 4,
    "vp": 4,
    "cto": 4,
}

SENIORITY_LEVEL_TO_NAME: dict[int, str] = {
    0: "intern",
    1: "junior",
    2: "mid",
    3: "senior",
    4: "staff_principal",
}

# Seniority level distance scoring matrix: (detected_level - target_level) -> score
SENIORITY_DISTANCE_SCORES: dict[int, float] = {
    0: 100.0,   # Exact level match
    -1: 80.0,   # 1 level below
    1: 90.0,    # 1 level above
    -2: 40.0,   # 2 levels below
    2: 80.0,    # 2 levels above
    -3: 15.0,   # 3 levels below
    3: 70.0,    # 3 levels above
    -4: 5.0,    # 4 levels below
    4: 60.0,    # 4 levels above
}

# Average tenure stability thresholds (months -> points)
STABILITY_TENURE_BINS: list[tuple[float, float]] = [
    (24.0, 100.0),  # 2+ years average tenure
    (18.0, 85.0),   # 1.5 - 2 years
    (12.0, 70.0),   # 1 - 1.5 years
    (6.0, 45.0),    # 6 - 12 months
    (0.0, 20.0),    # < 6 months
]

# Role presets for experience weighting
EXPERIENCE_ROLE_PRESETS: dict[str, dict[str, float]] = {
    "balanced": {
        "tenure_fit": 0.50,
        "seniority_fit": 0.30,
        "stability": 0.20,
    },
    "tenure_heavy": {
        "tenure_fit": 0.70,
        "seniority_fit": 0.20,
        "stability": 0.10,
    },
    "seniority_focus": {
        "seniority_fit": 0.50,
        "tenure_fit": 0.30,
        "stability": 0.20,
    },
    "stability_focus": {
        "stability": 0.40,
        "tenure_fit": 0.40,
        "seniority_fit": 0.20,
    },
}
