#Resolves Unicode discrepancies, typographic artifacts, hyphenated line-wraps, and extra whitespace.

import re
import unicodedata

# Common PDF typographic replacements (quotes, dashes, bullets, zero-width chars)
_TYPOGRAPHIC_TRANS = str.maketrans({
    "\u2018": "'", "\u2019": "'",
    "\u201c": '"', "\u201d": '"',
    "\u2013": "-", "\u2014": "-",
    "\u2022": "-", "\u25cf": "-", "\u25cb": "-",
    "\u25aa": "-", "\u25ab": "-", "\u25b8": "-",
    "\u2023": "-", "\u00b7": "-", "\u00a0": " ",
})


def normalize_unicode(text):
    """Normalize unicode characters, decompose ligatures, and clean symbols."""
    if not text:
        return ""

    # Decompose typographic ligatures (fi, fl, ffi) natively in C via NFKD
    text = unicodedata.normalize("NFKD", text)

    # Standardize quotation marks, dashes, bullets, and arrows
    text = text.translate(_TYPOGRAPHIC_TRANS).replace("\u2192", "->")

    # Strip zero-width non-printable characters and BOM
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text)

    # NFC normalize remaining characters (compose accented chars)
    return unicodedata.normalize("NFC", text)


def clean_line_breaks(text):
    """Fix hyphenation and normalize whitespace and line breaks."""
    # Fix mid-word hyphenation: "soft-\n  ware" → "software"
    text = re.sub(r"(\w)-\s*\n\s*([a-z])", r"\1\2", text)

    # Collapse runs of 3+ newlines into double newlines
    text = re.sub(r"\n{3,}", "\n\n", text)

    # Collapse horizontal whitespace runs into single space
    text = re.sub(r"[^\S\n]+", " ", text)

    # Clean leading and trailing line whitespace
    text = re.sub(r" +\n", "\n", text)
    text = re.sub(r"\n +", "\n", text)

    return text.strip()


def sanitize_text(raw_text: str) -> str:
    """Run full text sanitization pipeline on resume text (Unicode normalization & line breaks)."""
    text = normalize_unicode(raw_text or "")
    return clean_line_breaks(text)

