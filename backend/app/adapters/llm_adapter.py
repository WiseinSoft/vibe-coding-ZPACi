from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from app.orchestrator.models import OrchestratorContext


class LLMAdapter(ABC):
    """Model-agnostic adapter contract for all LLM providers."""

    @abstractmethod
    async def understand_intent(self, context: OrchestratorContext) -> dict[str, Any]:
        """Step 1: infer intent and return contextual understanding."""

    @abstractmethod
    async def extract_parameters(self, context: OrchestratorContext) -> dict[str, Any]:
        """Step 2: extract and validate SAP-relevant parameters."""

    @abstractmethod
    async def plan_actions(self, context: OrchestratorContext) -> dict[str, Any]:
        """Step 3: decide which SAP tools/APIs should be used."""

    @abstractmethod
    async def synthesize(self, context: OrchestratorContext) -> dict[str, Any]:
        """Step 5: generate user-facing answer and deep links."""
