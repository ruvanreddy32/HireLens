from math import fsum

from ml.resources.composite_scoring_patterns import MACRO_ROLE_PRESETS
from ml.scoring.common import resolve_weights


SECTION_PILLARS = {
    "skills": ("skills",),
    "experience": ("experience", "skills"),
    "projects": ("projects", "proof_of_work", "skills"),
}


def resolve_macro_weights(preset: str, custom_weights: dict | None, has_skills: bool) -> dict:
    balanced = MACRO_ROLE_PRESETS["balanced"]
    weights, _ = resolve_weights(MACRO_ROLE_PRESETS, tuple(balanced), balanced, preset, custom_weights)
    if has_skills:
        return weights
    remaining = {key: value for key, value in weights.items() if key != "skills"}
    if not sum(remaining.values()):
        remaining = {key: balanced[key] for key in remaining}
    total = sum(remaining.values())
    return {"skills": 0.0, **{key: value / total for key, value in remaining.items()}}


def recommendation_for(score: float, provisional: bool = False) -> str:
    if provisional:
        return "Review the available evidence. The evaluation is provisional."
    if score >= 80:
        return "Strong Advance: Candidate exceeds role expectations across core technical dimensions."
    if score >= 65:
        return "Advance to Phone Screen: Solid foundation; verify identified skill/experience gaps during interview."
    if score >= 50:
        return "Borderline: Consider only if candidate pool is constrained or if hiring for adjacent transferable skills."
    return "Do Not Advance: Low alignment with key job requirements."


def reweight(pillars: dict, weights: dict, failed_scoring_sections: list[str]) -> dict:
    contributions = [weight * pillars[key] for key, weight in weights.items()]
    score = max(0.0, min(100.0, round(sum(round(value, 2) for value in contributions), 2)))
    failed = [
        section for section, inputs in SECTION_PILLARS.items()
        if section in failed_scoring_sections and any(weights[pillar] > 0 for pillar in inputs)
    ]
    tier = next(
        (tier for cutoff, tier in ((85, "exceptional"), (70, "strong"), (55, "moderate"), (40, "marginal"))
         if score >= cutoff),
        "weak",
    )
    return {
        "match_score": score,
        "sort_score": max(0.0, min(100.0, fsum(contributions))),
        "tier": tier,
        "evaluation_status": "provisional" if failed else "complete",
        "failed_sections": failed,
        "recommendation": recommendation_for(score, bool(failed)),
    }
