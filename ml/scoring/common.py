"""Shared weight-resolution helpers for ML scoring modules."""

from typing import Mapping, Optional

from ml.resources.skill_aliases import resolve_skill_alias


def normalize_job_skills(
    required: list[str] | None,
    preferred: list[str] | None,
) -> tuple[list[str], list[str]]:
    """Count casing and aliases once, with required skills taking precedence."""
    seen: set[str] = set()
    normalized: tuple[list[str], list[str]] = ([], [])
    for skills, output in zip((required, preferred), normalized):
        for skill in skills or []:
            if not skill or not skill.strip():
                continue
            canonical = resolve_skill_alias(skill.strip())
            key = canonical.casefold()
            if key not in seen:
                seen.add(key)
                output.append(canonical)
    return normalized


def resolve_weights(
    presets: Mapping[str, Mapping[str, float]],
    keys: tuple[str, ...],
    default_weights: Mapping[str, float],
    preset: str = "balanced",
    custom_weights: Optional[Mapping[str, float]] = None,
    precision: int = 4,
) -> tuple[dict[str, float], str]:
    """Resolve preset or custom weights and normalize them so they sum to 1.0."""
    if custom_weights and isinstance(custom_weights, Mapping):
        base_weights: Mapping[str, float] = custom_weights
        preset_name = "custom"
    else:
        preset_name = preset.lower() if preset else "balanced"
        base_weights = presets.get(preset_name, presets["balanced"])

    raw = {k: float(base_weights.get(k, 0.0)) for k in keys}
    total = sum(raw.values())
    if total > 0:
        return {k: round(v / total, precision) for k, v in raw.items()}, preset_name

    fallback_total = sum(default_weights.get(k, 0.0) for k in keys) or 1.0
    return (
        {k: round(float(default_weights.get(k, 0.0)) / fallback_total, precision) for k in keys},
        preset_name,
    )
