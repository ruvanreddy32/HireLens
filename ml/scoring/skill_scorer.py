"""Unified skill scoring engine combining alias mapping, fuzzy matching, and graph expansion."""

import logging
from typing import Optional, Union

from rapidfuzz import fuzz, process

from ml.parsing.skills_parser import parse_skills_block
from ml.resources.skill_aliases import resolve_skill_alias
from ml.scoring.common import normalize_job_skills
from ml.scoring.graph_expansion_scorer import compute_graph_expansion_score

logger = logging.getLogger(__name__)


# String & Vocabulary Helpers

def _deduplicate_preserve_order(items: list[str]) -> list[str]:
    """Remove duplicates while preserving original order and casing."""
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        lower = item.lower()
        if lower not in seen:
            seen.add(lower)
            result.append(item)
    return result


def _canonicalise_skill_list(
    raw_skills: list[str],
    reference_vocab: list[str],
    score_cutoff: int = 82,
) -> list[str]:
    """Fuzzy match and canonicalize skill strings against a reference vocabulary."""
    if not raw_skills:
        return []

    if not reference_vocab:
        return [resolve_skill_alias(s) for s in raw_skills]

    canonical: list[str] = []
    for skill in raw_skills:
        resolved = resolve_skill_alias(skill)
        # Use stricter cutoff for short names (<= 3 chars) to avoid false positives
        effective_cutoff = 95 if len(resolved) <= 3 else score_cutoff

        match_result = process.extractOne(
            resolved,
            reference_vocab,
            scorer=fuzz.token_sort_ratio,
            score_cutoff=effective_cutoff,
        )

        canonical.append(match_result[0] if match_result is not None else resolved)

    return canonical


# Candidate Skill Harvesting

def extract_all_candidate_skills(
    candidate_data: Union[dict, list, str],
) -> list[str]:
    """Harvest and deduplicate skills across all parsed resume sections."""
    if not candidate_data:
        return []

    collected: list[str] = []

    # Case A: candidate_data is a raw string
    if isinstance(candidate_data, str):
        return parse_skills_block(candidate_data)

    # Case B: candidate_data is a list (strings or dicts)
    if isinstance(candidate_data, list):
        for item in candidate_data:
            if isinstance(item, dict) and "name" in item:
                collected.append(str(item["name"]))
            elif isinstance(item, str):
                collected.append(item)
        return _deduplicate_preserve_order(
            [s.strip("-•* \t") for s in collected if s and str(s).strip("-•* \t")]
        )

    # Case C: candidate_data is a full parsed resume dict
    if isinstance(candidate_data, dict):
        # 1. Primary: dedicated structured skills list
        skills_entries = candidate_data.get("skills", [])
        if isinstance(skills_entries, list):
            for entry in skills_entries:
                if isinstance(entry, dict) and "name" in entry:
                    collected.append(str(entry["name"]))
                elif isinstance(entry, str):
                    collected.append(entry)

        # 2. Tech stacks mentioned in projects
        projects = candidate_data.get("projects", [])
        if isinstance(projects, list):
            for proj in projects:
                if isinstance(proj, dict):
                    stack = proj.get("tech_stack", [])
                    if isinstance(stack, list):
                        for s in stack:
                            if isinstance(s, str):
                                collected.append(s)

        # 3. Skills mentioned in experience entries
        experiences = candidate_data.get("experience_entries", [])
        if isinstance(experiences, list):
            for exp in experiences:
                if isinstance(exp, dict):
                    mentioned = exp.get("mentioned_skills", [])
                    if isinstance(mentioned, list):
                        for s in mentioned:
                            if isinstance(s, str):
                                collected.append(s)

        # 4. Fallback: if nothing harvested yet, parse raw skills block
        if not collected and candidate_data.get("skills_block_raw"):
            collected.extend(parse_skills_block(candidate_data["skills_block_raw"]))

    return _deduplicate_preserve_order(
        [s.strip("-•* \t") for s in collected if s and str(s).strip("-•* \t")]
    )


# Direct Matching Helper

def compute_direct_skill_matches(
    candidate_skills: list[str],
    required_skills: list[str],
    preferred_skills: list[str],
) -> tuple[list[str], list[str], list[str], list[str]]:
    """Match candidate skills against JD vocabulary using aliases and rapidfuzz."""
    jd_required_resolved, jd_preferred_resolved = normalize_job_skills(required_skills, preferred_skills)
    reference_vocab = _deduplicate_preserve_order(
        jd_required_resolved + jd_preferred_resolved
    )

    candidate_canonical = _canonicalise_skill_list(
        candidate_skills, reference_vocab, score_cutoff=82
    )
    candidate_set_lower = {s.lower() for s in candidate_canonical}

    matched_required = [s for s in jd_required_resolved if s.lower() in candidate_set_lower]
    missing_required = [s for s in jd_required_resolved if s.lower() not in candidate_set_lower]
    matched_preferred = [s for s in jd_preferred_resolved if s.lower() in candidate_set_lower]
    missing_preferred = [s for s in jd_preferred_resolved if s.lower() not in candidate_set_lower]

    return matched_required, missing_required, matched_preferred, missing_preferred


# Main Unified Skill Scorer

def score_candidate_skills(
    candidate_data: Union[dict, list, str],
    required_skills: list[str],
    preferred_skills: Optional[list[str]] = None,
    required_weight: float = 0.80,
    preferred_weight: float = 0.20,
    graph_depth: int = 2,
    graph_depth_penalty: float = 0.5,
) -> dict:
    """Compute unified skill score with direct matches, audit metrics, and graph expansion."""
    req_skills, pref_skills = normalize_job_skills(required_skills, preferred_skills)

    # Normalize weights
    total_w = required_weight + preferred_weight
    if total_w > 0:
        w_req = required_weight / total_w
        w_pref = preferred_weight / total_w
    else:
        w_req, w_pref = 0.80, 0.20

    # Harvest all candidate skills across sections
    candidate_skills = extract_all_candidate_skills(candidate_data)

    # Empty inputs guard
    if not candidate_skills or not (req_skills or pref_skills):
        if not candidate_skills and (req_skills or pref_skills):
            logger.warning("score_candidate_skills: No candidate skills found.")
        empty_audit = {
            "matched_required": [],
            "missing_required": req_skills,
            "graph_recovered": [],
            "unrecovered_missing": req_skills,
            "matched_preferred": [],
            "missing_preferred": pref_skills,
        }
        return {
            "skill_score": 0.0,
            "required_effective_score": 0.0,
            "preferred_score": 0.0,
            "audit": empty_audit,
            "metadata": {
                "candidate_skills_count": 0,
                "required_count": len(req_skills),
                "preferred_count": len(pref_skills),
                "weights": {"required": w_req, "preferred": w_pref},
            },
        }

    # Direct fuzzy matching
    matched_required, missing_required, matched_preferred, missing_preferred = compute_direct_skill_matches(
        candidate_skills=candidate_skills,
        required_skills=req_skills,
        preferred_skills=pref_skills,
    )

    graph_recovered_items: list[dict] = []
    recovered_partial_credits: float = 0.0

    if missing_required:
        expansion_res = compute_graph_expansion_score(
            missing_required=missing_required,
            candidate_skills=candidate_skills,
            max_depth=graph_depth,
            depth_penalty=graph_depth_penalty,
        )

        expansions = expansion_res.get("expansions", [])
        for exp in expansions:
            score = exp.get("partial_score", 0.0)
            if score > 0.0:
                recovered_partial_credits += score
                graph_recovered_items.append({
                    "missing_skill": exp.get("missing_skill", ""),
                    "matched_via": exp.get("matched_via"),
                    "via_path": exp.get("via_path"),
                    "credit": round(score, 3),
                    "hop_depth": exp.get("hop_depth"),
                })
        unrecovered_missing = expansion_res.get("skills_unrecovered", [])
    else:
        unrecovered_missing = []

    num_req = len(req_skills)
    num_pref = len(pref_skills)

    # 1. Effective Required Score (Direct matches count 1.0 each + graph credits)
    if num_req > 0:
        total_required_credit = len(matched_required) + recovered_partial_credits
        effective_req_ratio = min(1.0, total_required_credit / num_req)
        required_effective_score = effective_req_ratio * 100.0
    else:
        required_effective_score = 100.0

    # 2. Preferred Score (Direct matches against preferred list)
    if num_pref > 0:
        preferred_ratio = min(1.0, len(matched_preferred) / num_pref)
        preferred_score = preferred_ratio * 100.0
    else:
        preferred_score = 100.0

    # 3. Final Blended Skill Score
    if num_req > 0 and num_pref > 0:
        skill_score = (w_req * required_effective_score) + (w_pref * preferred_score)
    elif num_req > 0:
        skill_score = required_effective_score
    else:
        skill_score = preferred_score

    audit_data = {
        "matched_required": matched_required,
        "missing_required": missing_required,
        "graph_recovered": graph_recovered_items,
        "unrecovered_missing": unrecovered_missing,
        "matched_preferred": matched_preferred,
        "missing_preferred": missing_preferred,
    }

    return {
        "skill_score": round(skill_score, 1),
        "required_effective_score": round(required_effective_score, 1),
        "preferred_score": round(preferred_score, 1),
        "audit": audit_data,
        "metadata": {
            "candidate_skills_count": len(candidate_skills),
            "required_count": num_req,
            "preferred_count": num_pref,
            "weights": {"required": round(w_req, 2), "preferred": round(w_pref, 2)},
        },
    }
