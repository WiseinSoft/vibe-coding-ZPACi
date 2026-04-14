from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from typing import Any

from app.orchestrator.models import OrchestratorContext


class SAPProxyClient(ABC):
    """Abstraction for SAP data retrieval through a secure proxy."""

    @abstractmethod
    async def fetch_finance_snapshot(self, context: OrchestratorContext) -> dict[str, Any]:
        """Return normalized finance data used by synthesis stage."""


class MockSAPProxyClient(SAPProxyClient):
    """Mock client used until real SAP connectivity is configured."""

    async def fetch_finance_snapshot(self, context: OrchestratorContext) -> dict[str, Any]:
        await asyncio.sleep(0.4)
        return {
            "company_code": context.extracted_parameters.get("company_code", "1710"),
            "period": context.extracted_parameters.get("period", "2026-03"),
            "ledger_balance": 94820000,
            "variance": -1200000,
            "source": "mock-sap-proxy",
        }
