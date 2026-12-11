import logging
from http import HTTPStatus
from typing import Annotated, Any

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Json
from starlette.concurrency import run_in_threadpool

from ml.api.schemas import (
    CandidateData,
    CandidateScoreResponse,
    ErrorDetail,
    ErrorResponse,
    GitHubVerification,
    JobDescriptionProfile,
    MacroPreset,
    MacroWeights,
    ParseAndScoreResponse,
    ParsedResumeResponse,
    ProofEvidence,
    RankingRequest,
    RankingResponse,
    ResumeMetadataResponse,
    ScoreCandidateRequest,
    SkillsAudit,
)
from ml.parsing.resume_parser import parse_resume
from ml.scoring.composite_scorer import score_candidate_match
from ml.scoring.ranking import resolve_macro_weights, reweight

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/api/v1",
    tags=["ML Engine"],
    responses={422: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)


def _contract_fields(data: dict[str, Any], model: type[BaseModel]) -> dict[str, Any]:
    return {key: data[key] for key in model.model_fields if key in data}


async def _check_form(request: Request, allowed_fields: set[str]) -> None:
    form = await request.form()
    if set(form) - allowed_fields or any(
        len(form.getlist(key)) != 1 or (isinstance(value, str) and not value.strip())
        for key, value in form.items()
    ):
        raise RequestValidationError([])


def _parse_upload(file: UploadFile) -> ParsedResumeResponse:
    parsed = parse_resume(file.file)
    if parsed.get("status") != "success":
        if parsed.get("error_code") == "RESUME_UNREADABLE":
            raise HTTPException(
                status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
                detail=ErrorDetail(
                    code="RESUME_UNREADABLE", message="The résumé PDF could not be read."
                ).model_dump(),
            )
        if parsed.get("error_code") != "ML_INTERNAL_ERROR":
            logger.error("Unexpected parser result")
        raise HTTPException(
            status_code=HTTPStatus.INTERNAL_SERVER_ERROR,
            detail=ErrorDetail(
                code="ML_INTERNAL_ERROR", message="The ML service could not complete the request."
            ).model_dump(),
        )
    reduced = _contract_fields(parsed, ParsedResumeResponse)
    reduced["metadata"] = _contract_fields(parsed["metadata"], ResumeMetadataResponse)
    if reduced.get("skills"):
        reduced.pop("skills_block_raw", None)
    for key in ("skills_block_raw", "projects_raw", "achievements_raw"):
        if not reduced.get(key):
            reduced.pop(key, None)
    return ParsedResumeResponse.model_validate(reduced)


def _score(
    candidate: CandidateData,
    jd_profile: JobDescriptionProfile,
    macro_weights: MacroWeights | None,
    preset: MacroPreset | None,
) -> CandidateScoreResponse:
    evaluation = score_candidate_match(
        candidate_data=candidate.model_dump(by_alias=True, exclude_unset=True),
        jd_profile=jd_profile.model_dump(),
        macro_weights=macro_weights,
        preset=preset,
    )
    score = _contract_fields(evaluation, CandidateScoreResponse)
    details = evaluation["pillar_details"]
    proof = details["proof_of_work"]
    evidence = _contract_fields(proof["evidence"], ProofEvidence)
    evidence["github_verification"] = _contract_fields(evidence["github_verification"], GitHubVerification)
    score["pillar_details"] = {
        "skills": {"audit": _contract_fields(details["skills"]["audit"], SkillsAudit)},
        "proof_of_work": {"sub_scores": proof["sub_scores"], "evidence": evidence},
    }
    return CandidateScoreResponse.model_validate(score)


def _parse_and_score_upload(
    file: UploadFile,
    jd_profile: JobDescriptionProfile,
    macro_weights: MacroWeights | None,
    preset: MacroPreset | None,
) -> ParseAndScoreResponse:
    parsed = _parse_upload(file)
    candidate = CandidateData.model_validate(parsed.model_dump(exclude_unset=True))
    return ParseAndScoreResponse(
        parsed_resume=parsed,
        evaluation=_score(candidate, jd_profile, macro_weights, preset),
    )


@router.post(
    "/parse-resume",
    summary="Parse a PDF resume into structured JSON",
    response_model=ParsedResumeResponse,
    response_model_exclude_unset=True,
)
async def parse_resume_endpoint(request: Request, file: UploadFile = File(...)):
    await _check_form(request, {"file"})
    return await run_in_threadpool(_parse_upload, file)


@router.post(
    "/score",
    summary="Score a parsed candidate against a job description",
    response_model=CandidateScoreResponse,
    response_model_exclude_unset=True,
)
def score_candidate_endpoint(payload: ScoreCandidateRequest):
    return _score(payload.candidate_data, payload.jd_profile, payload.macro_weights, payload.preset)


@router.post("/reweight", response_model=RankingResponse, summary="Reweight saved pillar scores")
def reweight_endpoint(payload: RankingRequest):
    weights = resolve_macro_weights(payload.preset, payload.macro_weights, payload.has_skill_requirements)
    return {
        "effective_weights": weights,
        "items": [
            reweight(item.pillar_scores.model_dump(), weights, item.failed_scoring_sections)
            for item in payload.items
        ],
    }


@router.post(
    "/parse-and-score",
    summary="Upload a resume PDF and score directly against a JD",
    response_model=ParseAndScoreResponse,
    response_model_exclude_unset=True,
)
async def parse_and_score_endpoint(
    request: Request,
    file: Annotated[UploadFile, File()],
    jd_profile: Annotated[Json[JobDescriptionProfile], Form(description="Job profile as JSON")],
    preset: Annotated[MacroPreset | None, Form(description="Overrides the job profile's role preset")] = None,
    macro_weights: Annotated[
        Json[MacroWeights | None] | None, Form(description="Custom macro weights as JSON")
    ] = None,
):
    await _check_form(request, {"file", "jd_profile", "preset", "macro_weights"})
    return await run_in_threadpool(_parse_and_score_upload, file, jd_profile, macro_weights, preset)
