from typing import Optional

from ml.resources.composite_scoring_patterns import SUMMARY_THRESHOLDS
from ml.scoring.skill_scorer import score_candidate_skills
from ml.scoring.experience_scorer import score_experience
from ml.scoring.project_scorer import score_projects
from ml.scoring.proof_of_work_scorer import score_proof_of_work
from ml.scoring.ranking import SECTION_PILLARS, resolve_macro_weights, reweight


def generate_executive_summary(
    recommendation: str,
    pillar_scores: dict[str, float],
    pillar_details: dict[str, dict],
    unavailable_pillars: frozenset[str] = frozenset(),
) -> dict:
    """Generate concise strengths, risks, and hiring recommendation."""
    strengths: list[str] = []
    risks: list[str] = []

    skills_data = pillar_details.get("skills", {})
    exp_data = pillar_details.get("experience", {})
    proj_data = pillar_details.get("projects", {})
    pow_data = pillar_details.get("proof_of_work", {})

    skills_audit = skills_data.get("audit", {})

    # Skills highlights
    if "skills" not in unavailable_pillars and pillar_scores["skills"] >= SUMMARY_THRESHOLDS["high_skill_cutoff"]:
        matched_len = len(skills_audit.get("matched_required", []))
        total_req = skills_data.get("metadata", {}).get("required_count", 0)
        strengths.append(
            f"Exceptional technical alignment: directly matches {matched_len}/{total_req} core JD skills."
        )

    recovered_items = skills_audit.get("graph_recovered", [])
    if "skills" not in unavailable_pillars and recovered_items:
        rec_names = ", ".join(item["missing_skill"] for item in recovered_items[:3])
        strengths.append(
            f"High stack adaptability: recovered transferable credit for {len(recovered_items)} skills "
            f"via domain graph expansion ({rec_names})."
        )

    # Experience highlights
    if "experience" not in unavailable_pillars and pillar_scores["experience"] >= SUMMARY_THRESHOLDS["high_experience_cutoff"]:
        metrics = exp_data.get("metrics", {})
        strengths.append(
            f"Strong career tenure and seniority: {metrics.get('total_experience_years', 0)} years "
            f"with detected level '{metrics.get('detected_seniority', '').upper()}'."
        )

    # Project highlights
    if "projects" not in unavailable_pillars and pillar_scores["projects"] >= SUMMARY_THRESHOLDS["high_project_cutoff"]:
        eval_projs = proj_data.get("evaluated_projects", [])
        top_name = eval_projs[0].get("name", "Flagship Project") if eval_projs else "Flagship"
        strengths.append(
            f"Demonstrated engineering depth in projects (e.g., '{top_name}') with verified "
            f"architectural complexity and quantified benchmarks."
        )

    # Proof of work highlights
    if "proof_of_work" not in unavailable_pillars and pillar_scores["proof_of_work"] >= SUMMARY_THRESHOLDS["high_pow_cutoff"]:
        ev = pow_data.get("evidence", {})
        repo_cnt = len(ev.get("profile_repos", [])) + len(ev.get("project_repos", []))
        demo_cnt = len(ev.get("live_demos", []))
        comp_cnt = len(ev.get("competitive_profiles", {}))
        hack_cnt = len(ev.get("hackathons_detected", []))

        evidence_parts = []
        if repo_cnt > 0:
            evidence_parts.append(f"{repo_cnt} code repository links")
        if demo_cnt > 0:
            evidence_parts.append(f"{demo_cnt} live application deployments")
        if comp_cnt > 0:
            evidence_parts.append("active competitive programming profiles (e.g. LeetCode/Kaggle)")
        if hack_cnt > 0:
            evidence_parts.append(f"{hack_cnt} hackathon / competition achievements")

        ev_str = ", ".join(evidence_parts) if evidence_parts else "verifiable code repositories and artifacts"
        strengths.append(f"Public engineering evidence: {ev_str}.")

    # Risks analysis
    if "skills" not in unavailable_pillars and pillar_scores["skills"] < SUMMARY_THRESHOLDS["low_skill_cutoff"]:
        missing = skills_audit.get("unrecovered_missing", [])
        if missing:
            risks.append(f"Missing primary core required skills: {', '.join(missing[:4])}.")

    if "experience" not in unavailable_pillars and pillar_scores["experience"] < SUMMARY_THRESHOLDS["low_experience_cutoff"]:
        metrics = exp_data.get("metrics", {})
        risks.append(
            f"Experience gap: candidate has {metrics.get('total_experience_years', 0)} yrs tenure "
            f"vs target of {metrics.get('target_yoe', 0)} yrs ({metrics.get('detected_seniority', '').upper()} "
            f"vs target {metrics.get('target_seniority', '').upper()})."
        )

    exp_subs = exp_data.get("sub_scores", {})
    if "experience" not in unavailable_pillars and exp_subs.get("stability", 100.0) < 50.0:
        metrics = exp_data.get("metrics", {})
        risks.append(
            f"Low employment stability: candidate averaged only {metrics.get('avg_tenure_months', 0)} "
            f"months per company across {metrics.get('company_count', 0)} positions."
        )

    if "proof_of_work" not in unavailable_pillars and pillar_scores["proof_of_work"] < SUMMARY_THRESHOLDS["low_pow_cutoff"]:
        if pillar_scores["projects"] >= SUMMARY_THRESHOLDS["high_project_cutoff"]:
            risks.append(
                "Proprietary/Enterprise profile: deep engineering complexity under potential NDA "
                "with minimal public portfolio or external repository footprint."
            )
        else:
            risks.append("No verifiable public code repositories, deployed live demos, or competitive coding profiles found.")

    if "projects" not in unavailable_pillars and pillar_scores["projects"] < SUMMARY_THRESHOLDS["low_project_cutoff"]:
        risks.append("Candidate projects show limited architectural complexity or lack quantified impact metrics.")

    return {
        "top_strengths": strengths,
        "potential_risks": risks,
        "recommendation": recommendation,
    }


def score_candidate_match(
    candidate_data: dict,
    jd_profile: dict,
    macro_weights: Optional[dict[str, float]] = None,
    preset: Optional[str] = None,
) -> dict:
    """Evaluate a candidate across all 4 pillars against a job description."""
    req_skills = jd_profile.get("required_skills", [])
    pref_skills = jd_profile.get("preferred_skills", [])
    target_yoe = float(jd_profile.get("target_yoe") or jd_profile.get("min_experience_years") or 0.0)
    max_yoe = jd_profile.get("max_yoe")
    target_seniority = jd_profile.get("target_seniority", "mid")

    pillar_presets = jd_profile.get("pillar_presets") or {}
    pillar_weights = jd_profile.get("pillar_weights") or {}

    active_preset = preset or jd_profile.get("role_preset", "balanced")
    active_macro_weights = macro_weights or jd_profile.get("macro_weights")
    norm_macro_weights = resolve_macro_weights(
        active_preset, active_macro_weights, any(skill.strip() for skill in (*req_skills, *pref_skills))
    )

    # 1. Skills
    skill_weights = pillar_weights.get("skills")
    skill_overrides = (
        {
            "required_weight": skill_weights.get("required", 0.0),
            "preferred_weight": skill_weights.get("preferred", 0.0),
        }
        if skill_weights
        else {}
    )
    skill_res = score_candidate_skills(
        candidate_data=candidate_data,
        required_skills=req_skills,
        preferred_skills=pref_skills,
        **skill_overrides,
    )

    # 2. Experience
    exp_res = score_experience(
        candidate_data=candidate_data,
        target_yoe=target_yoe,
        target_seniority=target_seniority,
        preset=pillar_presets.get("experience", "balanced"),
        custom_weights=pillar_weights.get("experience"),
    )

    # 3. Projects
    proj_res = score_projects(
        candidate_data=candidate_data,
        required_skills=req_skills,
        preferred_skills=pref_skills,
        preset=pillar_presets.get("projects", "balanced"),
        custom_weights=pillar_weights.get("projects"),
    )

    # 4. Proof of Work
    pow_res = score_proof_of_work(
        candidate_data=candidate_data,
        preset=pillar_presets.get("proof_of_work", "balanced"),
        custom_weights=pillar_weights.get("proof_of_work"),
    )

    pillar_scores = {
        "skills": float(skill_res.get("skill_score", 0.0)),
        "experience": float(exp_res.get("experience_score", 0.0)),
        "projects": float(proj_res.get("projects_score", 0.0)),
        "proof_of_work": float(pow_res.get("proof_of_work_score", 0.0)),
    }

    pillar_details = {
        "skills": skill_res,
        "experience": exp_res,
        "projects": proj_res,
        "proof_of_work": pow_res,
    }

    section_status = candidate_data.get("section_status") or {}
    if (
        not section_status
        and (candidate_data.get("projects_raw") or "").strip()
        and not candidate_data.get("projects")
    ):
        # Older stored résumés retained the section text without an extraction outcome.
        section_status = {"projects": "failed"}
    failed_scoring_sections = [section for section in SECTION_PILLARS if section_status.get(section) == "failed"]
    ranking = reweight(pillar_scores, norm_macro_weights, failed_scoring_sections)
    unavailable_pillars = frozenset(pillar for section in failed_scoring_sections for pillar in SECTION_PILLARS[section])
    executive_summary = generate_executive_summary(
        recommendation=ranking["recommendation"],
        pillar_scores=pillar_scores,
        pillar_details=pillar_details,
        unavailable_pillars=unavailable_pillars,
    )
    review_flags = {}
    if max_yoe is not None and section_status.get("experience") != "failed":
        above_max = candidate_data.get("total_experience_months", 0) > max_yoe * 12
        review_flags["above_max_experience"] = above_max
        if above_max:
            executive_summary["potential_risks"].append(
                "Recorded experience exceeds the job's stated maximum. Review the experience range."
            )

    return {
        "match_score": ranking["match_score"],
        "macro_weights": norm_macro_weights,
        "pillar_scores": pillar_scores,
        "pillar_details": pillar_details,
        "executive_summary": executive_summary,
        "evaluation_status": ranking["evaluation_status"],
        "failed_sections": ranking["failed_sections"],
        "failed_scoring_sections": failed_scoring_sections,
        **review_flags,
    }
