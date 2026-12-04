"""Safe PDF validation and text extraction engine."""

import hashlib
import io
import re
from dataclasses import dataclass

from pypdf import PdfReader

from app.core.config import get_settings
from app.core.exceptions import AppError

ALLOWED_MIME_TYPES = {"application/pdf", "application/x-pdf"}
PDF_MAGIC_HEADER = b"%PDF-"
MAX_EXTRACTED_CHARS = 60000


@dataclass(frozen=True)
class ParsedPDF:
    text: str
    page_count: int
    sha256_hash: str
    file_size_bytes: int


class PDFParserEngine:
    """Validates PDF magic bytes, size limits, and extracts sanitized text."""

    @staticmethod
    def sanitize_filename(filename: str) -> str:
        clean = re.sub(r"[^A-Za-z0-9._-]", "_", filename.strip())
        return clean[:120] or "resume.pdf"

    @classmethod
    def validate_and_extract(
        cls,
        *,
        content: bytes,
        content_type: str | None,
        filename: str,
    ) -> ParsedPDF:
        settings = get_settings()
        if not content:
            raise AppError("empty_file", "Uploaded PDF file is empty.", 400)
        if len(content) > settings.MAX_RESUME_SIZE_BYTES:
            raise AppError(
                "file_too_large",
                f"Resume exceeds maximum allowed size of {settings.MAX_RESUME_SIZE_BYTES // (1024*1024)} MB.",
                413,
            )
        if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
            raise AppError("invalid_mime_type", "Only PDF resumes (application/pdf) are accepted.", 400)
        if not content.lstrip().startswith(PDF_MAGIC_HEADER):
            raise AppError("invalid_pdf_signature", "File failed PDF magic-byte signature verification.", 400)
        if not filename.lower().endswith(".pdf"):
            raise AppError("invalid_extension", "Resume filename must end with .pdf.", 400)

        sha256_hash = hashlib.sha256(content).hexdigest()
        try:
            reader = PdfReader(io.BytesIO(content), strict=False)
            pages_text: list[str] = []
            for page in reader.pages[:30]:
                extracted = page.extract_text() or ""
                if extracted:
                    pages_text.append(extracted)
        except Exception as exc:
            raise AppError("pdf_parse_failed", f"Could not safely extract text from PDF: {exc}", 422) from exc

        combined = "\n\n".join(pages_text)
        # Strip null bytes and non-printable control characters except newlines/tabs
        sanitized = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", combined).strip()
        if len(sanitized) > MAX_EXTRACTED_CHARS:
            sanitized = sanitized[:MAX_EXTRACTED_CHARS]

        return ParsedPDF(
            text=sanitized,
            page_count=len(reader.pages),
            sha256_hash=sha256_hash,
            file_size_bytes=len(content),
        )
