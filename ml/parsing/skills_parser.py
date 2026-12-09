"""Heuristic extraction from a raw resume skills block."""

import re


def parse_skills_block(skills_block_raw: str) -> list[str]:
    """Parse raw skills section text into a list of cleaned skill names."""
    if not skills_block_raw or not skills_block_raw.strip():
        return []

    skills: list[str] = []
    seen_lower: set[str] = set()

    for line in skills_block_raw.split("\n"):
        line = line.strip()
        if not line:
            continue

        # Strip bullet prefixes and category headers (e.g. "Languages:")
        line = re.sub(r"^\s*[-•*]\s+", "", line)
        colon_match = re.match(r"^[A-Za-z0-9\s&/\-]+\s*:\s*", line)
        if colon_match:
            line = line[colon_match.end():]
        line = re.sub(r"^\s*[-•*]\s+", "", line)

        # Normalize inline separators and split tokens
        line = re.sub(r"\s+[-•*]\s+", " | ", line)
        tokens = re.split(r"\s*[|;,]\s*", line)

        for token in tokens:
            token = token.strip()
            if not token:
                continue

            # Strip parenthetical annotations (e.g. "Python (3 years)")
            token = re.sub(r"\s*\([^)]*\)\s*$", "", token).strip("-•* \t")
            if not token:
                continue

            lower = token.lower()
            if lower not in seen_lower:
                seen_lower.add(lower)
                skills.append(token)

    return skills
