"""Central Agent Orchestrator managing run lifecycle, events, and validation."""

import time
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiResult
from app.models.system import AgentEvent, AgentRun


class AgentOrchestrator:
    """Executes typed AI workflows while persisting full audit & telemetry state."""

    @staticmethod
    async def execute_run(
        db: AsyncSession,
        *,
        student_id: str | None,
        agent_name: str,
        input_payload: dict[str, Any],
        model_name: str,
        workflow: Callable[[AgentRun], Awaitable[GeminiResult]],
        injection_flagged: bool = False,
    ) -> tuple[AgentRun, GeminiResult]:
        run = AgentRun(
            student_id=student_id,
            agent_name=agent_name,
            status="running",
            input_payload=input_payload,
            model_name=model_name,
        )
        db.add(run)
        await db.flush()

        db.add(
            AgentEvent(
                run_id=run.id,
                event_type="lifecycle",
                step_name="started",
                details={"injection_flagged": injection_flagged},
            )
        )
        await db.flush()

        start = time.perf_counter()
        try:
            result = await workflow(run)
            run.status = "completed"
            run.output_payload = result.parsed.model_dump()
            run.token_usage = result.token_usage
            run.latency_ms = result.latency_ms or int((time.perf_counter() - start) * 1000)
            run.completed_at = datetime.now(UTC)
            db.add(
                AgentEvent(
                    run_id=run.id,
                    event_type="lifecycle",
                    step_name="completed",
                    details={"token_usage": result.token_usage, "latency_ms": run.latency_ms},
                )
            )
            await db.flush()
            return run, result
        except Exception as exc:
            run.status = "failed"
            run.error_message = str(exc)
            run.latency_ms = int((time.perf_counter() - start) * 1000)
            run.completed_at = datetime.now(UTC)
            db.add(
                AgentEvent(
                    run_id=run.id,
                    event_type="error",
                    step_name="failed",
                    details={"error": str(exc)},
                )
            )
            await db.flush()
            raise
