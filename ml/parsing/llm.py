import json
import logging
import os
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from math import isfinite
from typing import Callable, Optional

from dotenv import find_dotenv, load_dotenv
from groq import APIConnectionError, APIStatusError, Groq
from tenacity import retry, retry_if_exception, stop_after_attempt

load_dotenv(find_dotenv())
logger = logging.getLogger(__name__)

_CLIENT: Optional[Groq] = None
_MAX_RETRY_DELAY_SECONDS = 5.0


class _InvalidLLMResponseError(ValueError):
    """Raised internally when LLM output fails JSON parsing or schema checks."""


def get_groq_client() -> Groq:
    """Return a cached Groq client instance, or initialize one if not present."""
    global _CLIENT
    if _CLIENT is None:
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise ValueError("GROQ_API_KEY environment variable is not set or empty.")
        _CLIENT = Groq(api_key=api_key, timeout=25.0, max_retries=0)
    return _CLIENT


def call_llm(prompt: str, json_mode: bool = False) -> str:
    """Invoke the configured Groq chat model and return raw response text."""
    client = get_groq_client()
    kwargs = {
        "model": os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.1,
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}
    response = client.chat.completions.create(**kwargs)
    return response.choices[0].message.content or ""


def parse_json_response(raw: str) -> Optional[dict]:
    """Strip markdown fences and parse JSON. Returns None on failure."""
    cleaned = re.sub(r"^```(?:json)?\s*", "", raw.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned.strip())
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


def _retry_delay(exc: BaseException) -> float:
    if isinstance(exc, APIStatusError):
        retry_after = exc.response.headers.get("Retry-After")
        if retry_after:
            try:
                delay = float(retry_after)
            except ValueError:
                try:
                    until = parsedate_to_datetime(retry_after)
                    if until.tzinfo is None:
                        until = until.replace(tzinfo=timezone.utc)
                    delay = (until - datetime.now(timezone.utc)).total_seconds()
                except (ValueError, TypeError, OverflowError):
                    delay = 0.5
            if isfinite(delay):
                return max(0.0, delay)
    return 0.5


def _is_retryable_llm_error(exc: BaseException) -> bool:
    if isinstance(exc, (_InvalidLLMResponseError, APIConnectionError)):
        return True
    if isinstance(exc, APIStatusError):
        return (
            exc.status_code in (408, 429, 498, 500, 502, 503, 504)
            and _retry_delay(exc) <= _MAX_RETRY_DELAY_SECONDS
        )
    return False


@retry(
    stop=stop_after_attempt(2),
    wait=lambda state: _retry_delay(state.outcome.exception()),
    retry=retry_if_exception(_is_retryable_llm_error),
    reraise=True,
)
def _fetch_and_validate_json(
    prompt: str,
    required_key: Optional[str],
    response_validator: Callable[[dict], bool] | None,
) -> dict:
    raw_response = call_llm(prompt, json_mode=True)
    parsed = parse_json_response(raw_response)
    if parsed is None or (required_key and required_key not in parsed):
        raise _InvalidLLMResponseError(
            f"Missing expected JSON key '{required_key}'" if required_key else "Invalid JSON from LLM"
        )
    if response_validator is not None and not response_validator(parsed):
        raise _InvalidLLMResponseError(f"No usable entries for '{required_key}'")
    return parsed


def call_llm_json(
    prompt: str,
    required_key: Optional[str] = None,
    context: str = "llm",
    response_validator: Callable[[dict], bool] | None = None,
) -> Optional[dict]:
    """Call LLM in JSON mode with retry; return parsed dict or None when unavailable/invalid."""
    try:
        return _fetch_and_validate_json(prompt, required_key, response_validator)
    except ValueError as exc:
        if isinstance(exc, _InvalidLLMResponseError):
            logger.warning("%s: LLM returned invalid JSON after retries (%s)", context, exc)
        else:
            logger.info("%s: LLM not configured (%s)", context, exc)
        return None
    except APIStatusError as exc:
        logger.warning("%s: Groq request failed (HTTP %s)", context, exc.status_code)
        return None
    except Exception as exc:
        logger.warning("%s: LLM call failed (%s)", context, type(exc).__name__)
        return None

