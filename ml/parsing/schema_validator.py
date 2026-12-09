"""Post-extraction field validation, sanitization, and normalization via Pydantic."""

import re
from typing import Any, Literal, Optional

from pydantic import AliasChoices, BaseModel, Field, ValidationError, field_validator, model_validator

from ml.parsing.skills_parser import parse_skills_block

SectionStatus = Literal["extracted", "recovered", "absent", "failed"]

_MD_EXACT_RE = re.compile(r"^\[([^\]]+)\]\(([^)]+)\)$")
_MD_INLINE_RE = re.compile(r"\[([^\]]+)\]\([^)]+\)")


def _clean_opt_str(value: Any) -> Optional[str]:
    if value is None:
        return None
    s = str(value).strip()
    return s or None


def _coerce_str_list(value: Any, *, split_commas: bool = False) -> list[str]:
    if isinstance(value, str):
        items = value.split(",") if split_commas else [value]
        return [s.strip() for s in items if s.strip()]
    if isinstance(value, list):
        return [str(item).strip() for item in value if item and str(item).strip()]
    return []


class SkillEntry(BaseModel):
    name: str
    source: str = "explicit_list"

    @field_validator("name", mode="before")
    @classmethod
    def _validate_name(cls, v: Any) -> str:
        if not isinstance(v, str) or not v.strip():
            raise ValueError("Skill name must be a non-empty string")
        return v.strip()

    @field_validator("source", mode="before")
    @classmethod
    def _validate_source(cls, v: Any) -> str:
        return str(v).strip() if v else "explicit_list"


class EducationEntry(BaseModel):
    institution: Optional[str] = None
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    gpa_or_score: Optional[str] = None

    @field_validator("*", mode="before")
    @classmethod
    def _strip_strings(cls, v: Any) -> Optional[str]:
        return _clean_opt_str(v)

    @model_validator(mode="after")
    def _require_institution_or_degree(self) -> "EducationEntry":
        if not self.institution and not self.degree:
            raise ValueError("Education entry requires institution or degree")
        return self

    @field_validator("institution", "degree", mode="before")
    @classmethod
    def _require_text(cls, value: Any) -> Any:
        if value is not None and not isinstance(value, str):
            raise ValueError("Institution and degree must be text")
        return value


class ProjectEntry(BaseModel):
    name: str
    description: str = ""
    tech_stack: list[str] = Field(default_factory=list)
    date_or_duration: Optional[str] = None
    link: Optional[str] = None
    links: list[Any] = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def _normalize_project_fields(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            raise ValueError("Project entry must be a dict")

        entry = dict(data)
        raw_name = entry.get("name")
        if not isinstance(raw_name, str) or not raw_name.strip():
            raise ValueError("Project name must be a non-empty string")

        links = list(entry["links"]) if isinstance(entry.get("links"), list) else []
        links = [
            {"url": link["url"], "label": _clean_opt_str(link.get("label"))} if isinstance(link, dict) else link
            for link in links
            if isinstance(link, str) or (isinstance(link, dict) and isinstance(link.get("url"), str))
        ]
        match = _MD_EXACT_RE.match(raw_name.strip())
        if match:
            clean_name, url = match.group(1).strip(), match.group(2).strip()
            if not entry.get("link"):
                entry["link"] = url
            if not any(isinstance(lk, dict) and lk.get("url") == url for lk in links):
                links.insert(0, {"label": "Project", "url": url})
        else:
            clean_name = _MD_INLINE_RE.sub(r"\1", raw_name).strip().rstrip(":| -").strip()

        if not clean_name:
            raise ValueError("Project name cannot be empty after cleaning")

        if not entry.get("link") and links:
            first = links[0]
            if isinstance(first, dict) and "url" in first:
                entry["link"] = first["url"]
            elif isinstance(first, str):
                entry["link"] = first

        entry["name"] = clean_name
        entry["description"] = entry.get("description") or ""
        entry["links"] = links
        entry["tech_stack"] = _coerce_str_list(entry.get("tech_stack"), split_commas=True)
        return entry


class ExperienceEntry(BaseModel):
    title: Optional[str] = None
    company: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    duration_months: int = 0
    location: Optional[str] = None
    bullets: list[str] = Field(default_factory=list)
    mentioned_skills: list[str] = Field(default_factory=list)

    @field_validator("title", "company", "start_date", "end_date", "location", mode="before")
    @classmethod
    def _strip_optional(cls, v: Any) -> Optional[str]:
        return _clean_opt_str(v)

    @field_validator("duration_months", mode="before")
    @classmethod
    def _clamp_duration(cls, v: Any) -> int:
        return v if isinstance(v, int) and not isinstance(v, bool) and v >= 0 else 0

    @field_validator("bullets", "mentioned_skills", mode="before")
    @classmethod
    def _normalize_lists(cls, v: Any) -> list[str]:
        return _coerce_str_list(v)

    @model_validator(mode="after")
    def _require_title_or_company(self) -> "ExperienceEntry":
        if not self.title and not self.company:
            raise ValueError("Experience entry requires title or company")
        return self


class LLMExperienceEntry(ExperienceEntry):
    is_current: bool = False
    bullets: list[str] = Field(
        default_factory=list, validation_alias=AliasChoices("responsibilities", "bullets")
    )

    @model_validator(mode="before")
    @classmethod
    def _require_text_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            for key in ("title", "company", "start_date", "end_date"):
                if data.get(key) is not None and not isinstance(data[key], str):
                    raise ValueError(f"{key} must be text")
        return data


def _validate_collection(entries: Any, model: type[BaseModel]) -> list[dict]:
    if not isinstance(entries, list):
        return []
    validated: list[dict] = []
    for item in entries:
        if not isinstance(item, dict):
            continue
        try:
            validated.append(model.model_validate(item).model_dump())
        except ValidationError:
            continue
    return validated


def validate_section_entries(
    section_data: Any, key: str, model: type[BaseModel]
) -> tuple[list[dict], bool]:
    """Keep usable entries and report whether the nonempty list validated in full."""
    if not isinstance(section_data, dict) or section_data.get("extraction_failed"):
        return [], False
    raw_entries = section_data.get(key)
    if not isinstance(raw_entries, list):
        return [], False
    entries = _validate_collection(raw_entries, model)
    return entries, bool(entries) and len(entries) == len(raw_entries)


def validate_and_flag(result: dict, experience_status: SectionStatus | None = None) -> dict:
    """Validate, clean, and normalize extracted sections in result dictionary."""
    if result.get("status") != "success":
        return result

    section_status: dict[str, SectionStatus] = {}
    for section, raw_key, model in (
        ("skills", "skills_block_raw", SkillEntry),
        ("education", "education_raw", EducationEntry),
        ("projects", "projects_raw", ProjectEntry),
    ):
        raw_text = result.get(raw_key, "")
        entries, complete = validate_section_entries(
            result.pop(f"_{section}_data", None), section, model
        )
        status: SectionStatus = "extracted" if complete else "failed"
        if not entries and section == "skills":
            entries = [{"name": skill, "source": "heuristic"} for skill in parse_skills_block(raw_text)]
            if entries:
                status = "recovered"
        if not entries and not raw_text.strip():
            status = "absent"
        section_status[section] = status
        result[section] = entries

    result["experience_entries"] = _validate_collection(
        result.get("experience_entries", []), ExperienceEntry
    )
    if experience_status is None:
        if result["experience_entries"]:
            experience_status = "extracted"
        else:
            experience_status = "failed" if result.get("experience_block_raw", "").strip() else "absent"
    section_status["experience"] = experience_status
    result["section_status"] = section_status
    result.pop("segmentation_confidence", None)

    return result
