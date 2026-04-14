from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any


class OrchestratorStep(str, Enum):
    INTENT_AND_CONTEXT = "intent_and_context_understanding"
    PARAMETER_EXTRACTION = "parameter_extraction_and_validation"
    ACTION_PLANNING = "action_planning"
    DATA_RETRIEVAL = "data_retrieval"
    SYNTHESIS = "synthesis_and_generation"


class StepStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


@dataclass
class StepState:
    step: OrchestratorStep
    status: StepStatus = StepStatus.PENDING
    message: str = ""
    updated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    payload: dict[str, Any] = field(default_factory=dict)
    error: str | None = None


@dataclass
class OrchestratorContext:
    user_query: str
    user_id: str = "anonymous"
    locale: str = "ko-KR"
    permissions: list[str] = field(default_factory=list)
    extracted_parameters: dict[str, Any] = field(default_factory=dict)
    selected_tools: list[str] = field(default_factory=list)
    retrieved_data: dict[str, Any] = field(default_factory=dict)
    final_markdown: str = ""
    deep_links: list[dict[str, str]] = field(default_factory=list)
    intent_payload: dict[str, Any] = field(default_factory=dict)
