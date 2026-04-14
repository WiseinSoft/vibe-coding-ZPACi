from __future__ import annotations

import inspect
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

from app.adapters.llm_adapter import LLMAdapter
from app.orchestrator.models import (
    OrchestratorContext,
    OrchestratorStep,
    StepState,
    StepStatus,
)
from app.services.sap_proxy import SAPProxyClient


class ZPACiOrchestrator:
    """5-step orchestrator shared across all LLM providers."""

    def __init__(
        self,
        llm_adapter: LLMAdapter,
        sap_proxy_client: SAPProxyClient,
        on_step_update: Callable[[dict[str, Any]], Awaitable[None] | None] | None = None,
    ) -> None:
        self.llm_adapter = llm_adapter
        self.sap_proxy_client = sap_proxy_client
        self.on_step_update = on_step_update
        self.step_states = self._bootstrap_states()

    @staticmethod
    def _bootstrap_states() -> dict[OrchestratorStep, StepState]:
        return {
            step: StepState(step=step, message="waiting")
            for step in OrchestratorStep
        }

    async def run(self, context: OrchestratorContext) -> OrchestratorContext:
        await self._run_step(
            OrchestratorStep.INTENT_AND_CONTEXT,
            "사용자 질문 분석 및 권한 점검 중...",
            lambda: self.llm_adapter.understand_intent(context),
            on_success=lambda payload: self._apply_intent(context, payload),
        )
        await self._run_step(
            OrchestratorStep.PARAMETER_EXTRACTION,
            "SAP 파라미터 추출 및 검증 중...",
            lambda: self.llm_adapter.extract_parameters(context),
            on_success=lambda payload: self._apply_parameters(context, payload),
        )
        await self._run_step(
            OrchestratorStep.ACTION_PLANNING,
            "도구/API 계획 수립 중...",
            lambda: self.llm_adapter.plan_actions(context),
            on_success=lambda payload: self._apply_action_plan(context, payload),
        )
        await self._run_step(
            OrchestratorStep.DATA_RETRIEVAL,
            "SAP Proxy를 통해 데이터 조회 중...",
            lambda: self.sap_proxy_client.fetch_finance_snapshot(context),
            on_success=lambda payload: self._apply_retrieved_data(context, payload),
        )
        await self._run_step(
            OrchestratorStep.SYNTHESIS,
            "결과 정리 및 응답 생성 중...",
            lambda: self.llm_adapter.synthesize(context),
            on_success=lambda payload: self._apply_synthesis(context, payload),
        )
        return context

    async def _run_step(
        self,
        step: OrchestratorStep,
        running_message: str,
        work: Any,
        on_success: Any,
    ) -> None:
        self._set_step(step, StepStatus.RUNNING, running_message)
        await self._emit_step_update(step)
        try:
            payload = await work()
            on_success(payload)
            self._set_step(
                step,
                StepStatus.COMPLETED,
                f"{running_message} 완료",
                payload=payload,
            )
            await self._emit_step_update(step)
        except Exception as exc:  # noqa: BLE001
            self._set_step(step, StepStatus.FAILED, "failed", error=str(exc))
            await self._emit_step_update(step)
            raise

    async def _emit_step_update(self, step: OrchestratorStep) -> None:
        if self.on_step_update is None:
            return

        payload = self.serialize_step(step)
        result = self.on_step_update(payload)
        if inspect.isawaitable(result):
            await result

    def _apply_intent(self, context: OrchestratorContext, payload: dict[str, Any]) -> None:
        context.intent_payload = payload
        context.permissions = payload.get("permissions", ["period-close:read"])

    def _apply_parameters(self, context: OrchestratorContext, payload: dict[str, Any]) -> None:
        context.extracted_parameters = payload

    def _apply_action_plan(self, context: OrchestratorContext, payload: dict[str, Any]) -> None:
        context.selected_tools = payload.get("tools", [])

    def _apply_retrieved_data(self, context: OrchestratorContext, payload: dict[str, Any]) -> None:
        context.retrieved_data = payload

    def _apply_synthesis(self, context: OrchestratorContext, payload: dict[str, Any]) -> None:
        context.final_markdown = payload.get("markdown", "")
        context.deep_links = payload.get("deep_links", [])

    def _set_step(
        self,
        step: OrchestratorStep,
        status: StepStatus,
        message: str,
        payload: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        state = self.step_states[step]
        state.status = status
        state.message = message
        state.updated_at = datetime.now(timezone.utc)
        state.error = error
        if payload is not None:
            state.payload = payload

    def serialize_steps(self) -> list[dict[str, Any]]:
        return [
            self.serialize_step(step)
            for step in self.step_states
        ]

    def serialize_step(self, step: OrchestratorStep) -> dict[str, Any]:
        state = self.step_states[step]
        return {
            "step": step.value,
            "status": state.status.value,
            "message": state.message,
            "updated_at": state.updated_at.isoformat(),
            "payload": state.payload,
            "error": state.error,
        }
