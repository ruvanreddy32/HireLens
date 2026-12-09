import re

# Role title keywords used to detect entry headers
ROLE_KEYWORDS = {
    "engineer", "developer", "architect", "manager", "director", "lead",
    "analyst", "consultant", "designer", "scientist", "administrator",
    "coordinator", "specialist", "associate", "officer", "head", "chief",
    "president", "founder", "co-founder", "intern", "trainee", "fellow",
    "researcher", "professor", "lecturer", "instructor", "advisor",
    "strategist", "evangelist", "advocate", "technician", "operator",
    "assistant", "executive", "partner", "principal", "vp",
    "sre", "sde", "swe", "devops", "qa", "cto", "ceo", "cfo", "coo",
    "freelance", "contractor", "freelancer",
}

# Tokens indicating current ongoing employment
PRESENT_TOKENS = {"present", "current", "now", "ongoing", "till date", "today"}

# Date parsing patterns
MONTH_NAME_RE = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|"
    r"jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|"
    r"oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
)

DATE_ATOM_RE = (
    rf"(?:{MONTH_NAME_RE}\s*,?\s*\d{{4}})"
    r"|(?:\d{1,2}[/\-]\d{4})"
    r"|(?:\d{4})"
    r"|(?:present|current|now|ongoing|till\s+date|today)"
)

DATE_RANGE_RE = re.compile(
    rf"({DATE_ATOM_RE})\s*(?:[-–—]|to|through)\s*({DATE_ATOM_RE})",
    re.IGNORECASE,
)

HAS_DATE_RANGE_RE = re.compile(
    rf"(?:{DATE_ATOM_RE})\s*(?:[-–—]|to|through)\s*(?:{DATE_ATOM_RE})",
    re.IGNORECASE,
)

# Structural separator patterns
BULLET_RE = re.compile(r"^\s*[-•*]\s+")
BLANK_RE = re.compile(r"^\s*$")

# Location detection patterns
KNOWN_CITIES = {
    "remote", "hybrid",
    "london", "berlin", "paris", "tokyo", "singapore", "dubai", "sydney",
    "toronto", "mumbai", "bangalore", "bengaluru", "hyderabad", "pune",
    "chennai", "delhi", "kolkata", "noida", "gurgaon", "gurugram",
}

KNOWN_CITY_PHRASES = {
    "new york", "san francisco", "los angeles", "san diego", "san jose",
    "new delhi", "hong kong", "tel aviv", "sao paulo", "kuala lumpur",
    "mexico city", "buenos aires", "rio de janeiro",
}

LOCATION_INLINE_RE = re.compile(
    r"(?:^|\s*[-|,]\s*)"
    r"("
    r"[A-Z][a-zA-Z\s]+,\s*[A-Z]{2}(?:\s+\d{5})?"
    r"|[A-Z][a-z]+,\s*[A-Z][a-z]{2,12}"
    r"|Remote|Hybrid|On[- ]?site"
    r")\s*$",
    re.IGNORECASE,
)

LOCATION_STANDALONE_RE = re.compile(
    r"^\s*("
    r"[A-Z][a-zA-Z\s]+,\s*[A-Z][a-zA-Z\s]+"
    r"|[A-Z][a-zA-Z\s]+,\s*[A-Z]{2}(?:\s+\d{5})?"
    r"|Remote|Hybrid|On[- ]?site"
    r")\s*$",
    re.IGNORECASE,
)
