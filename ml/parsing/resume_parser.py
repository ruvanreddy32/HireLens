import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from pdfplumber.utils.exceptions import PdfminerException

from ml.parsing.pdf_extractor import extract_pdf_content
from ml.parsing.text_sanitizer import sanitize_text
from ml.parsing.section_segmenter import detect_sections
from ml.parsing.experience_parser import parse_experience_with_status, compute_total_experience_months
from ml.parsing.llm_segmenter import apply_llm_segmentation_fallback
from ml.parsing.llm_field_extractor import (
    extract_skills,
    extract_education,
    extract_projects,
    extract_experience_fields,
)
from ml.parsing.schema_validator import validate_and_flag

logger = logging.getLogger(__name__)


def parse_resume(pdf_source) -> dict:
    """Parse a PDF resume into a structured dictionary from a file path or file-like object."""
    if isinstance(pdf_source, (str, Path)):
        path = Path(pdf_source)
        if not path.is_file():
            return {
                "status": "error",
                "error_code": "RESUME_UNREADABLE",
            }

        if path.suffix.lower() != ".pdf":
            return {
                "status": "error",
                "error_code": "RESUME_UNREADABLE",
            }

    try:
        # 1. Extract raw text and layout in a single pass
        try:
            raw_text = extract_pdf_content(pdf_source)
        except PdfminerException:
            return {"status": "error", "error_code": "RESUME_UNREADABLE"}

        # 2. Sanitize and segment sections
        sanitized = sanitize_text(raw_text)
        if not sanitized:
            return {
                "status": "error",
                "error_code": "RESUME_UNREADABLE",
            }

        result = detect_sections(sanitized)
        if result.get("status") != "success":
            return {"status": "error", "error_code": "RESUME_UNREADABLE"}

        confidence_list = result.get("segmentation_confidence", [])

        # 3. LLM segmentation fallback for low-confidence sections
        result = apply_llm_segmentation_fallback(
            result, sanitized, confidence_list
        )

        # 4. Extract structured fields (skills, education, projects, experience) concurrently
        skills_raw = result.get("skills_block_raw", "")
        education_raw = result.get("education_raw", "")
        projects_raw = result.get("projects_raw", "")
        experience_raw = result.get("experience_block_raw", "")

        with ThreadPoolExecutor(max_workers=4) as executor:
            future_skills = executor.submit(extract_skills, skills_raw)
            future_edu = executor.submit(extract_education, education_raw)
            future_proj = executor.submit(extract_projects, projects_raw)
            future_exp = executor.submit(extract_experience_fields, experience_raw)

            skills_data = future_skills.result()
            education_data = future_edu.result()
            projects_data = future_proj.result()
            experience_data = future_exp.result()

        result["_skills_data"] = skills_data
        result["_education_data"] = education_data
        result["_projects_data"] = projects_data

        # 5. Extract experience entries and total tenure
        experience_entries, experience_status = parse_experience_with_status(
            experience_raw, llm_data=experience_data
        )
        result["experience_entries"] = experience_entries

        # 6. Validate the final entries and expose each section's extraction status.
        result = validate_and_flag(result, experience_status=experience_status)
        result["total_experience_months"] = compute_total_experience_months(
            result["experience_entries"]
        )
        return result

    except Exception:
        source_name = getattr(pdf_source, "name", str(pdf_source))
        logger.exception("parse_resume: unhandled exception for source '%s'", source_name)
        return {
            "status": "error",
            "error_code": "ML_INTERNAL_ERROR",
        }
