# Macro role presets: relative weights for skills, experience, projects, proof_of_work
MACRO_ROLE_PRESETS: dict[str, dict[str, float]] = {
    "balanced": {
        "skills": 0.35,
        "experience": 0.30,
        "projects": 0.20,
        "proof_of_work": 0.15,
    },
    "early_career_hacker": {
        "skills": 0.25,
        "experience": 0.05,
        "projects": 0.35,
        "proof_of_work": 0.35,
    },
    "enterprise_staff": {
        "skills": 0.30,
        "experience": 0.45,
        "projects": 0.20,
        "proof_of_work": 0.05,
    },
    "open_source_specialist": {
        "skills": 0.25,
        "experience": 0.15,
        "projects": 0.25,
        "proof_of_work": 0.35,
    },
    "deep_tech_r_and_d": {
        "skills": 0.40,
        "experience": 0.15,
        "projects": 0.35,
        "proof_of_work": 0.10,
    },
}

# Thresholds for generating highlights in executive summary
SUMMARY_THRESHOLDS = {
    "high_skill_cutoff": 80.0,
    "low_skill_cutoff": 50.0,
    "high_experience_cutoff": 80.0,
    "low_experience_cutoff": 45.0,
    "high_project_cutoff": 75.0,
    "low_project_cutoff": 40.0,
    "high_pow_cutoff": 70.0,
    "low_pow_cutoff": 25.0,
}
