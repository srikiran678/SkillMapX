"""Official google-genai SDK wrapper with timeouts, retries, and usage tracking."""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.exceptions import AppError

T = TypeVar("T", bound=BaseModel)
logger = logging.getLogger("skillmap.gemini")


@dataclass(frozen=True)
class GeminiResult:
    parsed: Any
    model_name: str
    token_usage: dict[str, int]
    latency_ms: int


class GeminiClient:
    """Thin production wrapper around google.genai.Client."""

    def __init__(self, api_key: str | None = None, model_name: str | None = None) -> None:
        settings = get_settings()
        self.api_key = api_key if api_key is not None else settings.GEMINI_API_KEY
        self.model_name = model_name or settings.GEMINI_MODEL
        self.timeout_seconds = settings.GEMINI_TIMEOUT_SECONDS
        self.max_retries = settings.GEMINI_MAX_RETRIES
        self._client = genai.Client(api_key=self.api_key) if self.api_key else None

    def _sync_generate(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        response_schema: type[T],
        temperature: float,
    ) -> Any:
        assert self._client is not None
        return self._client.models.generate_content(
            model=self.model_name,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=response_schema,
                temperature=temperature,
            ),
        )

    async def generate_structured(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        response_schema: type[T],
        temperature: float = 0.2,
    ) -> GeminiResult:
        if not self.api_key or self._client is None:
            raise AppError(
                "gemini_not_configured",
                "GEMINI_API_KEY is not configured. Add it to backend/.env to run live AI workflows.",
                status_code=503,
            )

        last_err: Exception | None = None
        start = time.perf_counter()

        for attempt in range(self.max_retries + 1):
            try:
                raw_resp = await asyncio.wait_for(
                    asyncio.to_thread(
                        self._sync_generate,
                        system_instruction=system_instruction,
                        user_prompt=user_prompt,
                        response_schema=response_schema,
                        temperature=temperature,
                    ),
                    timeout=self.timeout_seconds,
                )
                raw_text = getattr(raw_resp, "text", None)
                if not raw_text:
                    raise ValueError("Empty response text from Gemini")

                parsed = response_schema.model_validate_json(raw_text)
                usage_meta = getattr(raw_resp, "usage_metadata", None)
                token_usage = {
                    "prompt_tokens": int(getattr(usage_meta, "prompt_token_count", 0) or 0),
                    "completion_tokens": int(getattr(usage_meta, "candidates_token_count", 0) or 0),
                    "total_tokens": int(getattr(usage_meta, "total_token_count", 0) or 0),
                }
                latency_ms = int((time.perf_counter() - start) * 1000)
                return GeminiResult(
                    parsed=parsed,
                    model_name=self.model_name,
                    token_usage=token_usage,
                    latency_ms=latency_ms,
                )
            except TimeoutError as exc:
                last_err = exc
                logger.warning("Gemini timeout on attempt %s", attempt + 1)
            except Exception as exc:
                last_err = exc
                logger.warning("Gemini error on attempt %s: %s", attempt + 1, exc)

            if attempt < self.max_retries:
                await asyncio.sleep(0.5 * (2**attempt))

        if isinstance(last_err, asyncio.TimeoutError):
            raise AppError("ai_timeout", "Gemini request timed out after retries.", 504)
        raise AppError("ai_invalid_response", f"AI structured output validation failed: {last_err}", 502)
