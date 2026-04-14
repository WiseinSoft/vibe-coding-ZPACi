from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncGenerator
from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.adapters.mock_llm_adapter import MockLLMAdapter
from app.api.schemas import ChatRequest, ChatResponse
from app.orchestrator.models import OrchestratorContext
from app.orchestrator.zpaci_orchestrator import ZPACiOrchestrator
from app.services.sap_proxy import MockSAPProxyClient

router = APIRouter(prefix="/api", tags=["zpaci"])
HEARTBEAT_INTERVAL_SECONDS = 8


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "Z-PACi backend scaffold"}


async def _run_chat(payload: ChatRequest) -> ChatResponse:
    context = OrchestratorContext(
        user_query=payload.message,
        user_id=payload.user_id,
        locale=payload.locale,
    )
    orchestrator = ZPACiOrchestrator(
        llm_adapter=MockLLMAdapter(),
        sap_proxy_client=MockSAPProxyClient(),
    )
    result_context = await orchestrator.run(context)
    return ChatResponse(
        markdown=result_context.final_markdown,
        deep_links=result_context.deep_links,
        steps=orchestrator.serialize_steps(),
    )


@router.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest) -> ChatResponse:
    return await _run_chat(payload)


@router.post("/chat/mock", response_model=ChatResponse)
async def chat_mock(payload: ChatRequest) -> ChatResponse:
    return await _run_chat(payload)


@router.post("/chat/stream")
async def chat_stream(payload: ChatRequest) -> StreamingResponse:
    queue: asyncio.Queue[dict] = asyncio.Queue()
    context = OrchestratorContext(
        user_query=payload.message,
        user_id=payload.user_id,
        locale=payload.locale,
    )

    async def on_step_update(step_payload: dict) -> None:
        await queue.put({"event": "step", "data": step_payload})

    orchestrator = ZPACiOrchestrator(
        llm_adapter=MockLLMAdapter(),
        sap_proxy_client=MockSAPProxyClient(),
        on_step_update=on_step_update,
    )

    async def run_orchestration() -> None:
        try:
            result_context = await orchestrator.run(context)
            await queue.put(
                {
                    "event": "result",
                    "data": {
                        "markdown": result_context.final_markdown,
                        "deep_links": result_context.deep_links,
                        "steps": orchestrator.serialize_steps(),
                    },
                }
            )
        except Exception as exc:  # noqa: BLE001
            await queue.put({"event": "error", "data": {"message": str(exc)}})
        finally:
            await queue.put({"event": "done", "data": {"status": "finished"}})

    task = asyncio.create_task(run_orchestration())

    async def event_stream() -> AsyncGenerator[str, None]:
        try:
            while True:
                try:
                    event = await asyncio.wait_for(
                        queue.get(),
                        timeout=HEARTBEAT_INTERVAL_SECONDS,
                    )
                except TimeoutError:
                    heartbeat = {
                        "event": "heartbeat",
                        "data": {"ts": datetime.now(timezone.utc).isoformat()},
                    }
                    payload_text = json.dumps(heartbeat["data"], ensure_ascii=False)
                    yield f"event: {heartbeat['event']}\ndata: {payload_text}\n\n"
                    continue

                payload_text = json.dumps(event["data"], ensure_ascii=False)
                yield f"event: {event['event']}\ndata: {payload_text}\n\n"
                if event["event"] == "done":
                    break
        finally:
            await task

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
