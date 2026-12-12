"""Contracts for the resume parsing and scoring API."""

from math import isfinite
from typing import AbstractSet, Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

from ml.parsing.schema_validator import SectionStatus

from ml.resources.composite_scoring_patterns import MACRO_ROLE_PRESETS
from ml.resources.experience_scoring_patterns import EXPERIENCE_ROLE_PRESETS
from ml.resources.project_scoring_patterns import PROJECT_ROLE_PRESETS
from ml.resources.proof_of_work_patterns import ROLE_PRESETS as PROOF_OF_WORK_ROLE_PRESETS
from ml.resources.segmenter_patterns import EMAIL_PATTERN


PILLAR_ROLE_PRESETS = {
    "experience": EXPERIENCE_ROLE_PRESETS,
    "projects": PROJECT_ROLE_PRESETS,
    "proof_of_work": PROOF_OF_WORK_ROLE_PRESETS,
}
PILLAR_WEIGHT_KEYS = {
    "skills": {"required", "preferred"},
    **{name: presets["balanced"].keys() for name, presets in PILLAR_ROLE_PRESETS.items()},
}


def _validate_preset(value: str, presets: dict) -> str:
    name = value.lower()
    if name not in presets:
        raise ValueError(f"Unknown preset '{value}'. Expected one of: {', '.join(presets)}")
    return name


def _validate_macro_preset(value: str) -> str:
    return _validate_preset(value, MACRO_ROLE_PRESETS)


def _validate_pillar_presets(values: dict[str, str]) -> dict[str, str]:
    for pillar, preset in values.items():
        if pillar not in PILLAR_ROLE_PRESETS:
            raise ValueError(f"Presets are unsupported for pillar '{pillar}'")
        values[pillar] = _validate_preset(preset, PILLAR_ROLE_PRESETS[pillar])
    return values


def _validate_weights(values: dict[str, float], allowed_keys: AbstractSet[str]) -> dict[str, float]:
    unknown = values.keys() - allowed_keys
    if unknown:
        raise ValueError(f"Unsupported weight keys: {', '.join(sorted(unknown))}")
    total = sum(values.values())
    if total <= 0 or not isfinite(total):
        raise ValueError("Weights must have a positive, finite total")
    return values


def _validate_macro_weights(values: dict[str, float]) -> dict[str, float]:
    return _validate_weights(values, MACRO_ROLE_PRESETS["balanced"].keys())


def _validate_pillar_weights(values: dict[str, dict[str, float]]) -> dict[str, dict[str, float]]:
    for pillar, weights in values.items():
        if pillar not in PILLAR_WEIGHT_KEYS:
            raise ValueError(f"Weights are unsupported for pillar '{pillar}'")
        _validate_weights(weights, PILLAR_WEIGHT_KEYS[pillar])
    return values


MacroPreset = Annotated[str, AfterValidator(_validate_macro_preset)]
Weight = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
MacroWeights = Annotated[dict[str, Weight], AfterValidator(_validate_macro_weights)]
PillarPresets = Annotated[dict[str, str], AfterValidator(_validate_pillar_presets)]
PillarWeights = Annotated[dict[str, dict[str, Weight]], AfterValidator(_validate_pillar_weights)]
Months = Annotated[int, Field(ge=0)]


def _public_profile_links(links: dict[str, str | None]) -> dict[str, str | None]:
    return {
        key: value for key, value in links.items()
        if key.strip().lower() != "email"
        and (
            value is None
            or not (EMAIL_PATTERN.fullmatch(value.strip()) or value.strip().lower().startswith("mailto:"))
        )
    }


PublicProfileLinks = Annotated[dict[str, str | None], AfterValidator(_public_profile_links)]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class JobDescriptionProfile(ContractModel):
    title: str = ""
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    target_yoe: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    max_yoe: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    target_seniority: str = "mid"
    role_preset: MacroPreset = Field(default="balanced", description="Preset used when no endpoint preset is supplied")
    pillar_presets: PillarPresets | None = Field(default=None, description="Per-pillar presets")
    pillar_weights: PillarWeights | None = Field(default=None, description="Custom weights override the corresponding pillar preset")
    macro_weights: MacroWeights | None = Field(default=None, description="Custom macro weights for this job")

    @model_validator(mode="after")
    def validate_experience_range(self) -> "JobDescriptionProfile":
        if self.max_yoe is not None and self.max_yoe < self.target_yoe:
            raise ValueError("Maximum experience must be at least the minimum")
        return self


class CandidateMetadata(ContractModel):
    links: PublicProfileLinks | None = None


class CandidateProjectLink(ContractModel):
    label: str | None = None
    url: str | None = None


class CandidateProject(ContractModel):
    name: str | None = None
    title: str | None = None
    description: str | None = None
    tech_stack: list[str] | None = None
    date_or_duration: str | None = None
    link: str | None = None
    github_link: str | None = None
    url: str | None = None
    repo: str | None = None
    links: list[str | CandidateProjectLink] | None = None


class CandidateExperience(ContractModel):
    title: str | None = None
    company: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    duration_months: Months | None = None
    mentioned_skills: list[str] | None = None
    location: str | None = None
    bullets: list[str] | None = None


class CandidateGitHubRepo(ContractModel):
    name: str
    full_name: str | None = None
    fork: bool | None = None
    private: bool | None = None


class CandidateGitHubTelemetry(ContractModel):
    verified: bool = False
    github_username: str | None = None
    username: str | None = None
    repos: list[CandidateGitHubRepo] = Field(default_factory=list)
    publicRepoNames: list[str] = Field(default_factory=list)
    forkedRepoNames: list[str] = Field(default_factory=list)


class CandidateSkill(ContractModel):
    name: str
    source: str = "explicit_list"


class ResumeSectionStatuses(ContractModel):
    skills: SectionStatus
    education: SectionStatus
    projects: SectionStatus
    experience: SectionStatus


class ResumeEducation(ContractModel):
    institution: str | None = None
    degree: str | None = None
    field_of_study: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    gpa_or_score: str | None = None


class CandidateData(ContractModel):
    status: Literal["success"] | None = None
    metadata: CandidateMetadata = Field(default_factory=CandidateMetadata)
    skills: list[str | CandidateSkill] = Field(default_factory=list)
    education: list[ResumeEducation] = Field(default_factory=list)
    experience_entries: list[CandidateExperience] = Field(default_factory=list)
    total_experience_months: Months = 0
    projects: list[CandidateProject] = Field(default_factory=list)
    skills_block_raw: str | None = None
    projects_raw: str | None = None
    achievements_raw: str | None = None
    section_status: ResumeSectionStatuses | None = None
    github_telemetry: CandidateGitHubTelemetry | None = None


class ScoreCandidateRequest(ContractModel):
    candidate_data: CandidateData
    jd_profile: JobDescriptionProfile
    macro_weights: MacroWeights | None = Field(default=None, description="Overrides job-level macro weights")
    preset: MacroPreset | None = Field(default=None, description="Overrides the job profile's role preset")


class ResumeMetadataResponse(ContractModel):
    links: PublicProfileLinks = Field(default_factory=dict)


class ResumeProjectLinkResponse(ContractModel):
    label: str | None = None
    url: str


class ResumeProjectResponse(ContractModel):
    name: str
    description: str
    tech_stack: list[str]
    date_or_duration: str | None = None
    link: str | None = None
    links: list[str | ResumeProjectLinkResponse]


class ParsedResumeResponse(ContractModel):
    status: Literal["success"]
    metadata: ResumeMetadataResponse
    skills: list[str | CandidateSkill]
    education: list[ResumeEducation]
    experience_entries: list[CandidateExperience]
    total_experience_months: Months
    projects: list[ResumeProjectResponse]
    skills_block_raw: str = ""
    projects_raw: str = ""
    achievements_raw: str = ""
    section_status: ResumeSectionStatuses


class PillarScores(ContractModel):
    skills: float
    experience: float
    projects: float
    proof_of_work: float


class SkillsAudit(ContractModel):
    matched_required: list[str]
    missing_required: list[str]
    matched_preferred: list[str]


class SkillsDetails(ContractModel):
    audit: SkillsAudit


class GitHubVerification(ContractModel):
    verified_projects: list[str]
    unverified_projects: list[str]
    forked_projects: list[str] = Field(default_factory=list)
    project_count: int
    average_score: float


class ProofEvidence(ContractModel):
    project_repos: list[str]
    live_demos: list[str]
    github_verification: GitHubVerification


class ProofSubScores(ContractModel):
    code_repos: float
    live_deployments: float
    problem_solving: float
    hackathons: float


class ProofDetails(ContractModel):
    sub_scores: ProofSubScores
    evidence: ProofEvidence


class PillarDetails(ContractModel):
    skills: SkillsDetails
    proof_of_work: ProofDetails


class ExecutiveSummary(ContractModel):
    top_strengths: list[str]
    potential_risks: list[str]
    recommendation: str


class CandidateScoreResponse(ContractModel):
    match_score: float
    pillar_scores: PillarScores
    evaluation_status: Literal["complete", "provisional"]
    failed_sections: list[Literal["skills", "projects", "experience"]]
    failed_scoring_sections: list[Literal["skills", "projects", "experience"]]
    above_max_experience: bool | None = None
    pillar_details: PillarDetails
    executive_summary: ExecutiveSummary

    @model_validator(mode="after")
    def validate_status(self) -> "CandidateScoreResponse":
        if (self.evaluation_status == "provisional") != bool(self.failed_sections):
            raise ValueError("Evaluation status must agree with its failed sections")
        return self


class ErrorDetail(ContractModel):
    code: Literal["INVALID_REQUEST", "RESUME_UNREADABLE", "ML_INTERNAL_ERROR"]
    message: str


class RankingItem(ContractModel):
    pillar_scores: PillarScores
    failed_scoring_sections: list[Literal["skills", "projects", "experience"]]


class RankingRequest(ContractModel):
    preset: MacroPreset = "balanced"
    macro_weights: MacroWeights | None = None
    has_skill_requirements: bool
    items: list[RankingItem]


class RankedScore(ContractModel):
    match_score: float
    sort_score: float
    tier: Literal["exceptional", "strong", "moderate", "marginal", "weak"]
    evaluation_status: Literal["complete", "provisional"]
    failed_sections: list[Literal["skills", "projects", "experience"]]
    recommendation: str


class RankingResponse(ContractModel):
    effective_weights: PillarScores
    items: list[RankedScore]


class ErrorResponse(ContractModel):
    detail: ErrorDetail


class ParseAndScoreResponse(ContractModel):
    parsed_resume: ParsedResumeResponse
    evaluation: CandidateScoreResponse
