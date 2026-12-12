# HireLens Resume Parsing Architecture & Workflow Specification

This document provides a comprehensive, end-to-end technical explanation of how resumes are parsed within HireLens. It details each parsing stage, every function involved, its parameters, return values, operational purpose, and includes PlantUML diagrams representing the pipeline architecture and runtime flow.

---

## 1. High-Level Architecture Overview

The HireLens resume parsing engine operates as a hybrid, multi-stage pipeline designed for high accuracy, low latency (< 3s per document), and complete resilience.

The pipeline comprises six distinct sequential stages:
1. **Single-Pass Extraction & Layout Analysis (`pdf_extractor.py`)**: Reads page geometry, bounding boxes, text words, and hyperlink annotations in a single disk I/O pass.
2. **Text Normalization & Sanitization (`text_sanitizer.py`)**: Resolves Unicode discrepancies, typographic artifacts, hyphenated line-wraps, and extra whitespace.
3. **Boundary Segmentation & Metadata Extraction (`section_segmenter.py`)**: Detects candidate contact info, links, unheadered bios, and segments raw text into distinct section blocks (`skills`, `experience`, `education`, `projects`, `summary`, `achievements`).
4. **Conditional LLM Segmentation Fallback (`llm_segmenter.py`)**: Invoked only if heuristic confidence margins fall below threshold ($\Delta < 3$), segmenting unformatted or non-standard resumes without discarding valid sections.
5. **Concurrent Field Extraction (`llm_field_extractor.py` & `experience_parser.py`)**: Dispatches a 4-worker thread pool to extract structured data for Skills, Education, Projects, and Experience in parallel, extracting all work experience entries in a single batch prompt.
6. **Schema Validation & Normalization (`schema_validator.py`)**: Strips markdown markup, validates field integrity, computes non-overlapping career tenure, and prunes temporary staging keys.

---

## 2. PlantUML Workflow Diagrams

### 2.1 Complete End-to-End Activity Workflow

```plantuml
@startuml HireLens_Resume_Parsing_Workflow
skinparam backgroundColor #FFFFFF
skinparam ActivityBackgroundColor #F8FAFC
skinparam ActivityBorderColor #334155
skinparam ActivityFontColor #0F172A
skinparam ArrowColor #2563EB
skinparam DecisionBackgroundColor #EFF6FF
skinparam DecisionBorderColor #2563EB

title HireLens Resume Parsing Engine - Complete Workflow

start

:Input PDF Path;
-> parse_resume(pdf_path);

partition "Stage 1: PDF Layout & Content Extraction" {
    :extract_pdf_content(pdf_path);
    note right
        Opens PDF with pdfplumber once.
        Extracts words, hyperlinks & columns.
    end note
    :extract_text_with_layout(pdf_path);
    :_tag_words_with_hyperlinks();
    :_cluster_columns();
    :_format_pages_data_to_text();
}

partition "Stage 2: Text Normalization" {
    :sanitize_text(raw_text);
    :normalize_unicode(text);
    :clean_line_breaks(text);
}

partition "Stage 3: Section Segmentation & Metadata" {
    :detect_sections(sanitized_text);
    :_extract_metadata(lines);
    note right
        Extracts Name, Email, Phone,
        LinkedIn, GitHub, Location.
    end note
    :_detect_section_at_line();
    if (Pre-section text exists?) then (yes)
        if (_is_summary_text()?) then (yes)
            :Route to summary_raw;
        else (no)
            :Route via keyword density;
        endif
    endif
    :_split_education_projects();
}

partition "Stage 4: Low-Confidence LLM Fallback" {
    :Check segmentation_confidence;
    if (Confidence margin < 3 and not header_regex?) then (yes)
        :apply_llm_segmentation_fallback();
        :segment_with_llm(sanitized_text);
        :Overlay LLM labels onto empty/low-conf buckets;
    else (no)
        :Keep heuristic section buckets;
    endif
}

partition "Stage 5: Concurrent 4-Way Structured Extraction" {
    fork
        :extract_skills(skills_block_raw);
        note right
            Prompt LLM for skills JSON
        end note
    fork again
        :extract_education(education_raw);
        note right
            Prompt LLM for education JSON
        end note
    fork again
        :extract_projects(projects_raw);
        note right
            Prompt LLM for projects JSON
        end note
    fork again
        :extract_experience_fields(experience_block_raw);
        note right
            Prompt LLM for all jobs in 1 call
        end note
    end fork

    :parse_experience_entries(experience_block_raw, llm_data);
    if (LLM data present and valid?) then (yes)
        :_parse_experience_from_llm();
    else (offline fallback)
        :_parse_experience_heuristically();
    endif
    :compute_total_experience_months(experience_entries);
    note right
        Merges overlapping date ranges
    end note
}

partition "Stage 6: Schema Validation & Normalization" {
    :validate_and_flag(result);
    :_validate_skills();
    :_validate_education();
    :_validate_projects();
    :_validate_experience();
    :Prune internal staging keys (_*);
}

:Return Standardized Candidate Dictionary;
stop
@enduml
```

### 2.2 Sequence Interaction Diagram

```plantuml
@startuml HireLens_Resume_Parsing_Sequence
autonumber
skinparam responseMessageBelowArrow true
skinparam BoxPadding 10
skinparam ParticipantPadding 10

actor Client
box "HireLens Core Pipeline" #F8FAFC
participant "resume_parser" as RP
participant "pdf_extractor" as PE
participant "text_sanitizer" as TS
participant "section_segmenter" as SS
participant "llm_segmenter" as LS
participant "experience_parser" as EP
participant "schema_validator" as SV
end box

box "LLM Services (Groq)" #EFF6FF
participant "llm_field_extractor" as LFE
participant "Groq API (Llama 3.1)" as LLM
end box

Client -> RP : parse_resume(pdf_path)
RP -> PE : extract_pdf_content(pdf_path)
PE --> RP : (raw_text, pages_data)

RP -> TS : sanitize_text(raw_text)
TS --> RP : sanitized_text

RP -> SS : detect_sections(sanitized_text)
SS --> RP : heuristic_result (buckets, metadata, confidence)

alt Confidence Margin < 3
    RP -> LS : apply_llm_segmentation_fallback(result, sanitized, confidence)
    LS -> LLM : segment_with_llm(sanitized_text)
    LLM --> LS : sections JSON
    LS --> RP : merged_result
end

group Concurrent ThreadPool (max_workers=4)
    RP -> LFE : extract_skills(skills_raw)
    LFE -> LLM : Prompt Skills
    RP -> LFE : extract_education(education_raw)
    LFE -> LLM : Prompt Education
    RP -> LFE : extract_projects(projects_raw)
    LFE -> LLM : Prompt Projects
    RP -> LFE : extract_experience_fields(experience_raw)
    LFE -> LLM : Prompt Batch Experience
    LLM --> LFE : skills_data
    LLM --> LFE : education_data
    LLM --> LFE : projects_data
    LLM --> LFE : experience_data
end

RP -> EP : parse_experience_entries(experience_raw, llm_data)
EP --> RP : experience_entries
RP -> EP : compute_total_experience_months(experience_entries)
EP --> RP : total_experience_months

RP -> SV : validate_and_flag(result)
SV --> RP : final_candidate_dict

RP --> Client : {status: "success", candidate_data}
@enduml
```

---

## 3. Module & Function Reference

### 3.1 Pipeline Orchestrator: `ml/parsing/resume_parser.py`

#### `parse_resume(pdf_path) -> dict`
* **Purpose**: Master entry point coordinating the 6 stages of document parsing. Ensures file validity, runs layout extraction, normalizes text, executes heuristic segmentation with conditional LLM fallback, spawns 4 worker threads for structured field extraction, processes experience timelines, validates schemas, and formats the output.
* **Parameters**:
  * `pdf_path` (`str | Path`): Filepath to the candidate PDF resume.
* **Return Value**:
  * On success:
    ```python
    {
        "status": "success",
        "metadata": {
            "raw_name_text": "Pooja Sundaram",
            "raw_contact_text": "pooja.sundaram.dev@gmail.com | +91 99887 76655 | Gurugram, Haryana",
            "links": {
                "email": "pooja.sundaram.dev@gmail.com",
                "github": "https://github.com/poojasundaram",
                "linkedin": "https://linkedin.com/in/poojasundaram"
            }
        },
        "summary_raw": "Full-Stack Engineer with 5 years experience...",
        "skills_block_raw": "Node.js, Express, TypeScript, React...",
        "experience_block_raw": "Full-Stack Developer\nFreshworks...",
        "education_raw": "B.Tech in Information Technology...",
        "projects_raw": "Multi-Tenant Auth Engine...",
        "achievements_raw": "",
        "skills": [
            {"name": "Node.js", "source": "explicit_list"},
            {"name": "TypeScript", "source": "explicit_list"}
        ],
        "education": [
            {
                "institution": "DTU",
                "degree": "B.Tech",
                "field_of_study": "Information Technology",
                "start_date": None,
                "end_date": "2017",
                "gpa_or_score": None
            }
        ],
        "projects": [
            {
                "name": "Multi-Tenant Auth Engine",
                "description": "Engineered distributed session validation...",
                "tech_stack": ["Node.js", "Redis"],
                "date_or_duration": None,
                "link": "https://github.com/example/auth",
                "links": [{"label": "GitHub", "url": "https://github.com/example/auth"}]
            }
        ],
        "experience_entries": [
            {
                "title": "Full-Stack Developer",
                "company": "Freshworks",
                "start_date": "2017-06-01",
                "end_date": "2024-10-01",
                "duration_months": 88,
                "location": "Chennai, India",
                "bullets": ["Architected scalable microservices..."],
                "mentioned_skills": ["Node.js", "React"]
            }
        ],
        "total_experience_months": 88
    }
    ```
  * On error: `{"status": "error", "message": str}`

---

### 3.2 PDF & Layout Extraction: `ml/parsing/pdf_extractor.py`

#### `extract_pdf_content(pdf_path) -> tuple[str, list[dict]]`
* **Purpose**: Reads a PDF document in a single pass using `pdfplumber`. Returns both the fully reconstructed multi-column markdown text and the low-level geometry/column data for all pages, eliminating redundant file opening and layout extraction.
* **Parameters**: `pdf_path` (`str | Path`): Path to PDF document.
* **Returns**: Tuple `(raw_text, pages_data)`.

#### `extract_text_with_layout(pdf_path) -> list[dict]`
* **Purpose**: Extracts bounding coordinates, words (`x_tolerance=3`, `y_tolerance=3`), PDF annotation hyperlinks, and clusters words into column arrays.
* **Parameters**: `pdf_path` (`str | Path`).
* **Returns**: `list[dict]` where each element contains `page_number`, `width`, `height`, `words`, `columns`, `num_columns`, and `hyperlinks`.

#### `_cluster_columns(words, gap_threshold_ratio=0.35) -> list[list[dict]]`
* **Purpose**: Detects multi-column PDF layouts by calculating horizontal gaps between word bounding boxes (`x0`). Assigns each word to its appropriate column boundary to preserve left-to-right reading order.
* **Parameters**:
  * `words` (`list[dict]`): List of word objects from `pdfplumber`.
  * `gap_threshold_ratio` (`float`): Gap fraction relative to page width.
* **Returns**: `list[list[dict]]` (list of column word lists).

#### `_tag_words_with_hyperlinks(words, hyperlinks) -> None`
* **Purpose**: Performs 2D collision detection between word bounding boxes (`x0`, `top`, `x1`, `bottom`) and PDF hyperlink annotations. Attaches `hyperlink_uri` directly to intersecting words in-place.
* **Parameters**:
  * `words` (`list[dict]`): Words on page.
  * `hyperlinks` (`list[dict]`): Page annotations containing URIs.
* **Returns**: `None` (mutates words).

#### `_words_to_lines(words) -> list[str]`
* **Purpose**: Groups words in a column by visual vertical coordinates (`top`) into single text lines. Calls `_format_words_into_line`.
* **Parameters**: `words` (`list[dict]`): Word elements in a column.
* **Returns**: `list[str]` of reconstructed text lines.

#### `_format_words_into_line(words) -> str`
* **Purpose**: Assembles individual words into a formatted line. Identifies runs of words tagged with the same hyperlink and formats them as Markdown links: `[Text](uri)`.
* **Parameters**: `words` (`list[dict]`).
* **Returns**: `str` formatted line.

#### `_format_pages_data_to_text(pages_data) -> str`
* **Purpose**: Reconstructs complete multi-column text across all pages from pre-computed `pages_data` without disk I/O.
* **Parameters**: `pages_data` (`list[dict]`).
* **Returns**: `str` full document text.

---

### 3.3 Text Sanitization: `ml/parsing/text_sanitizer.py`

#### `sanitize_text(raw_text, pages_data=None) -> str`
* **Purpose**: Main text normalizer preparing raw PDF strings for segmentation. Runs Unicode character normalization, mid-word hyphenation repair, and whitespace condensation.
* **Parameters**:
  * `raw_text` (`str`): Raw text extracted from PDF.
  * `pages_data` (`list[dict]`, optional): Page layout data if text needs reconstruction.
* **Returns**: `str` sanitized, clean text.

#### `normalize_unicode(text) -> str`
* **Purpose**: Replaces non-standard bullet symbols, smart quotes, typographical ligatures, and dashes using `UNICODE_REPLACEMENTS`, then applies `unicodedata.normalize("NFC", text)`.
* **Parameters**: `text` (`str`).
* **Returns**: `str` normalized text.

#### `clean_line_breaks(text) -> str`
* **Purpose**:
  1. Fixes mid-word line-wrap hyphenation (`"soft-\n ware"` $\rightarrow$ `"software"`).
  2. Collapses 3+ consecutive newlines into double newlines (`\n\n`).
  3. Collapses horizontal tab and multi-space runs into a single space while keeping line breaks intact.
  4. Trims leading and trailing spaces per line.
* **Parameters**: `text` (`str`).
* **Returns**: `str` cleanly broken text.

---

### 3.4 Heuristic Section Segmentation: `ml/parsing/section_segmenter.py`

#### `detect_sections(sanitized_text) -> dict`
* **Purpose**: Splits sanitized text into candidate metadata and distinct section buckets (`summary`, `skills`, `experience`, `education`, `projects`, `achievements`). Accurately splits combined Education/Projects sections without disturbing standard degrees, coursework, or GPAs.
* **Parameters**: `sanitized_text` (`str`): Normalized text.
* **Returns**:
  ```python
  {
      "status": "success",
      "metadata": {
          "raw_name_text": str,
          "raw_contact_text": str,
          "links": dict
      },
      "summary_raw": str,
      "skills_block_raw": str,
      "experience_block_raw": str,
      "education_raw": str,
      "projects_raw": str,
      "achievements_raw": str,
      "segmentation_confidence": list[dict]
  }
  ```

#### `_detect_section_at_line(line) -> str | None`
* **Purpose**: Checks whether an individual text line represents a section heading. First tests explicit regex patterns (`_SECTION_PATTERNS`). If no regex matches, tests all-caps short lines against `_SECTION_KEYWORD_TRIGGERS` using word boundaries (`\b`) to prevent substring collisions (e.g. `"NETWORK ENGINEER"` will not match `"work"`).
* **Parameters**: `line` (`str`).
* **Returns**: Section key string (`"skills"`, `"experience"`, `"education"`, `"projects"`, `"summary"`, `"achievements"`) or `None`.

#### `_extract_metadata(lines) -> tuple[str | None, str | None, int, dict]`
* **Purpose**: Scans the first 10 lines of the document to extract candidate name, phone number, email, links, and location. Filters out document titles (`"Curriculum Vitae"`, `"Resume"`). Immediately terminates the header scan upon encountering any section header.
* **Parameters**: `lines` (`list[str]`).
* **Returns**: `(name_text, raw_contact, header_end_index, profile_links)`.

#### `_extract_profile_links(contact_text) -> dict[str, str]`
* **Purpose**: Scans contact text using specialized regex patterns (`EMAIL_PATTERN`, `PHONE_PATTERN`, `LINKEDIN_PATTERN`, `GITHUB_PATTERN`, `URL_PATTERN`).
* **Parameters**: `contact_text` (`str`).
* **Returns**: `dict` mapping link types to resolved URLs or values.

#### `_is_summary_text(text) -> bool`
* **Purpose**: Evaluates unheadered blocks before the first explicit section heading. Checks punctuation, sentence length, and absence of dates to verify if it is a professional summary bio rather than skills or experience.
* **Parameters**: `text` (`str`).
* **Returns**: `bool`.

#### `_split_education_projects(combined_text) -> tuple[str, str, bool]`
* **Purpose**: Separates combined Education & Projects sections using project sub-header detection while safeguarding degree names, coursework lines, and GPAs from being false-split.
* **Parameters**: `combined_text` (`str`).
* **Returns**: `(education_text, projects_text, split_ambiguous)`.

#### `_classify_by_keywords_with_scores(text) -> tuple[str, dict]`
* **Purpose**: Computes token overlap between body text words and keyword sets (`_SKILLS_KEYWORDS`, `_EXPERIENCE_KEYWORDS`, `_EDUCATION_KEYWORDS`), weighting dates and bullet points for experience.
* **Parameters**: `text` (`str`).
* **Returns**: `(best_category, scores_dict)`.

#### `_build_confidence_obj(section, scores, header_match=False) -> dict`
* **Purpose**: Constructs confidence tracking metadata recording margin $\Delta = (\text{Score}_{\text{top}} - \text{Score}_{2\text{nd}})$.
* **Parameters**: `section` (`str`), `scores` (`dict`), `header_match` (`bool`).
* **Returns**: `dict` confidence record.

---

### 3.5 LLM Fallback Segmentation: `ml/parsing/llm_segmenter.py`

#### `apply_llm_segmentation_fallback(heuristic_result, sanitized_text, confidence_list) -> tuple[dict, list[str]]`
* **Purpose**: Checks `confidence_list`. If any non-header section has margin $\Delta < 3$, invokes Groq LLM to segment the resume. Overlays the LLM result onto low-confidence sections and backfills sections that were completely empty in the heuristic pass.
* **Parameters**:
  * `heuristic_result` (`dict`): Output of `detect_sections`.
  * `sanitized_text` (`str`): Full sanitized resume string.
  * `confidence_list` (`list[dict]`): Confidence metadata.
* **Returns**: `tuple[dict, list[str]]` -> `(merged_result, low_confidence_sections)`.

#### `segment_with_llm(sanitized_text) -> dict | None`
* **Purpose**: Sends the complete resume text to Groq with `_SEGMENTATION_PROMPT_TEMPLATE`. Parses strictly structured section boundaries into labeled JSON blocks.
* **Parameters**: `sanitized_text` (`str`).
* **Returns**: `dict` containing `{"sections": [{"label": ..., "text": ..., "confidence": ...}]}` or `None`.

#### `_parse_json_response(raw) -> dict | None`
* **Purpose**: Strips Markdown JSON code blocks (````json ... ````) and parses JSON text safely.
* **Parameters**: `raw` (`str`).
* **Returns**: `dict | None`.

---

### 3.6 LLM Client & Field Extraction: `ml/parsing/llm.py` & `ml/parsing/llm_field_extractor.py`

#### `get_groq_client() -> Groq` (`llm.py`)
* **Purpose**: Manages a cached singleton `Groq` client instance with upfront `GROQ_API_KEY` validation and a 25-second connection/request timeout.
* **Returns**: Cached `Groq` client instance.

#### `call_llm(prompt) -> str` (`llm.py`)
* **Purpose**: Executes chat completions with Groq model (`GROQ_MODEL`, default `llama-3.1-8b-instant`) at temperature `0.1`.
* **Parameters**: `prompt` (`str`).
* **Returns**: `str` completion response text.

#### `extract_skills(skills_raw) -> dict` (`llm_field_extractor.py`)
* **Purpose**: Extracts structured skill records via LLM prompt `_SKILLS_PROMPT_TEMPLATE`.
* **Parameters**: `skills_raw` (`str`): Raw text of the skills section.
* **Returns**: `{"skills": [{"name": str, "source": "explicit_list" | "embedded_text"}]}`.

#### `extract_education(education_raw) -> dict` (`llm_field_extractor.py`)
* **Purpose**: Extracts structured academic institutions, degree titles, majors, dates, and GPAs via LLM prompt `_EDUCATION_PROMPT_TEMPLATE`.
* **Parameters**: `education_raw` (`str`): Raw education text.
* **Returns**: `{"education": [{"institution": str, "degree": str, "field_of_study": str, "start_date": str, "end_date": str, "gpa_or_score": str}]}`.

#### `extract_projects(projects_raw) -> dict` (`llm_field_extractor.py`)
* **Purpose**: Extracts project records, Markdown hyperlink titles, descriptions, and explicitly mentioned technology stacks via LLM prompt `_PROJECTS_PROMPT_TEMPLATE`.
* **Parameters**: `projects_raw` (`str`): Raw projects text.
* **Returns**: `{"projects": [{"name": str, "description": str, "tech_stack": list[str], "date_or_duration": str, "link": str, "links": list[dict]}]}`.

#### `extract_experience_fields(experience_block_text) -> dict` (`llm_field_extractor.py`)
* **Purpose**: Batch extracts all employment entries from the experience section in a single LLM prompt `_EXPERIENCE_PROMPT_TEMPLATE`. Extracts company, role, location, dates, bullets, and named technologies.
* **Parameters**: `experience_block_text` (`str`): Raw text of the experience section.
* **Returns**: `{"experience": [{"company": str, "title": str, "location": str, "start_date": str, "end_date": str, "is_current": bool, "responsibilities": list[str], "mentioned_skills": list[str]}]}`.

---

### 3.7 Experience & Tenure Engine: `ml/parsing/experience_parser.py`

#### `parse_experience_entries(raw_text, llm_data=None) -> list[dict]`
* **Purpose**: High-level experience entry parser. If batch `llm_data` is provided, executes `_parse_experience_from_llm`. If LLM data is unavailable or failed, immediately falls back to `_parse_experience_heuristically`.
* **Parameters**: `raw_text` (`str`), `llm_data` (`dict`, optional).
* **Returns**: `list[dict]` of standard experience records.

#### `_parse_experience_from_llm(raw_text, llm_data) -> list[dict]`
* **Purpose**: Converts batch LLM extraction records into canonical schemas. Parses dates using `_parse_single_date`, computes tenure with `_compute_duration_months`, sanitizes bullets, and attaches mentioned skills.
* **Parameters**: `raw_text` (`str`), `llm_data` (`dict`).
* **Returns**: `list[dict]` canonical experience entries.

#### `_parse_experience_heuristically(raw_text) -> list[dict]`
* **Purpose**: 100% offline regex heuristic parser. Splits text into per-job line blocks using `_split_into_entry_blocks` and parses each job block via `_parse_entry_block`.
* **Parameters**: `raw_text` (`str`).
* **Returns**: `list[dict]`.

#### `_split_into_entry_blocks(lines) -> list[list[str]]`
* **Purpose**: Segments experience section lines into individual job blocks by finding date range regex matches (`_HAS_DATE_RANGE_RE`) and walking backwards up to 3 non-bullet header lines.
* **Parameters**: `lines` (`list[str]`).
* **Returns**: `list[list[str]]` (lines grouped per employment role).

#### `_parse_entry_block(lines) -> dict`
* **Purpose**: Extracts title, company, dates, duration, location, and bullet points from an individual job block using regular expressions.
* **Parameters**: `lines` (`list[str]`).
* **Returns**: Single job entry dictionary.

#### `_compute_duration_months(start_raw, end_raw, is_current=False) -> int`
* **Purpose**: Calculates inclusive duration in months between start and end dates. If `is_current` is True, computes duration relative to current month.
* **Parameters**: `start_raw` (`str`), `end_raw` (`str`), `is_current` (`bool`).
* **Returns**: `int` duration in months ($\ge 0$).

#### `_parse_single_date(raw) -> datetime | None`
* **Purpose**: Parses arbitrary date representations (`"06/2020"`, `"June 2020"`, `"2020"`, `"Present"`) into normalized `datetime` objects.
* **Parameters**: `raw` (`str`).
* **Returns**: `datetime | None`.

#### `compute_total_experience_months(entries) -> int`
* **Purpose**: Computes total non-overlapping career tenure in months across all employment roles. Sorts intervals by start date and merges overlapping or simultaneous jobs to ensure accurate tenure computation without double-counting.
* **Parameters**: `entries` (`list[dict]`): List of parsed experience entries.
* **Returns**: `int` non-overlapping tenure months.

---

### 3.8 Schema Validation & Sanitization: `ml/parsing/schema_validator.py`

#### `validate_and_flag(result) -> dict`
* **Purpose**: Master validation gatekeeper. Validates all field collections (`skills`, `education`, `projects`, `experience_entries`), filters empty entries, strips internal staging keys (`_skills_data`, `_education_data`, `_projects_data`, `_low_confidence_sections`, `segmentation_confidence`), and returns clean, uniform candidate data.
* **Parameters**: `result` (`dict`): Candidate parsing dictionary.
* **Returns**: `dict` validated, normalized candidate dictionary.

#### `_validate_skills(skills_data) -> list[dict]`
* **Purpose**: Validates skill entries, discards empty names, and strips extra whitespace.
* **Parameters**: `skills_data` (`dict`).
* **Returns**: `list[dict]` of entries `{"name": str, "source": str}`.

#### `_validate_education(education_data) -> list[dict]`
* **Purpose**: Validates education records, ensuring at least one of `institution` or `degree` is populated.
* **Parameters**: `education_data` (`dict`).
* **Returns**: `list[dict]` of normalized education entries.

#### `_validate_projects(projects_data) -> list[dict]`
* **Purpose**: Sanitizes project titles, unwraps Markdown links (`[Title](url)`), standardizes primary and multi-link lists, and converts string tech stacks into arrays.
* **Parameters**: `projects_data` (`dict`).
* **Returns**: `list[dict]` of normalized project entries.

#### `_validate_experience(experience_entries) -> list[dict]`
* **Purpose**: Validates experience records, ensuring non-negative durations and clean string formatting for titles, companies, locations, and bullet arrays.
* **Parameters**: `experience_entries` (`list[dict]`).
* **Returns**: `list[dict]` of normalized experience entries.

---

## 4. Pipeline Execution Summary Table

| Stage | Module | Primary Function | Primary Inputs | Primary Outputs | Execution Mode |
|---|---|---|---|---|---|
| **1. PDF Extract** | `pdf_extractor.py` | `extract_pdf_content()` | PDF file path | `(raw_text, pages_data)` | Synchronous (Single Pass) |
| **2. Sanitize** | `text_sanitizer.py` | `sanitize_text()` | Raw PDF text | `sanitized_text` | Synchronous (Regex / NFC) |
| **3. Segment** | `section_segmenter.py` | `detect_sections()` | Sanitized text | Section buckets + Confidence | Heuristic & Regex |
| **4. Fallback** | `llm_segmenter.py` | `apply_llm_segmentation_fallback()` | Buckets + Confidence | Overlaid Section Buckets | Conditional (Margin < 3) |
| **5. Field Extract** | `llm_field_extractor.py` | `extract_skills()`, `extract_education()`, `extract_projects()`, `extract_experience_fields()` | Respective section raw strings | Structured dictionaries per section | Concurrent (`ThreadPoolExecutor(4)`) |
| **5. Experience** | `experience_parser.py` | `parse_experience_entries()`, `compute_total_experience_months()` | Raw experience + LLM batch data | Structured jobs + non-overlapping tenure | Batch LLM + Offline Fallback |
| **6. Validate** | `schema_validator.py` | `validate_and_flag()` | Full candidate dictionary | Canonical candidate schema | Synchronous Normalizer |
