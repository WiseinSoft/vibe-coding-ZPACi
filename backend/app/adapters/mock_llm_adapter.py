from __future__ import annotations

import asyncio
from typing import Any

from app.adapters.llm_adapter import LLMAdapter
from app.orchestrator.models import OrchestratorContext


class MockLLMAdapter(LLMAdapter):
    """Mock adapter for validating orchestration lifecycle."""

    async def understand_intent(self, context: OrchestratorContext) -> dict[str, Any]:
        await asyncio.sleep(0.4)
        return {
            "intent": "period_close_health_check",
            "permissions": ["period-close:read", "fiori-deeplink:open"],
            "confidence": 0.96,
        }

    async def extract_parameters(self, context: OrchestratorContext) -> dict[str, Any]:
        await asyncio.sleep(0.4)
        # Lightweight placeholder extraction.
        return {
            "company_code": "1710",
            "period": "2026-03",
            "currency": "KRW",
        }

    async def plan_actions(self, context: OrchestratorContext) -> dict[str, Any]:
        await asyncio.sleep(0.4)
        return {
            "tools": [
                "sap_proxy.get_trial_balance",
                "sap_proxy.get_close_task_status",
            ],
            "reasoning": "마감 관련 핵심 지표를 최소 호출로 확인합니다.",
        }

    async def synthesize(self, context: OrchestratorContext) -> dict[str, Any]:
        await asyncio.sleep(0.4)
        data = context.retrieved_data
        markdown = f"""## 결산 브리핑

- **법인코드**: {data.get("company_code")}
- **마감 대상 기간**: {data.get("period")}
- **총계정원장 잔액**: {data.get("ledger_balance"):,} KRW
- **전기 대비 차이**: {data.get("variance"):,} KRW

| 항목 | 값 | 상태 |
| --- | ---: | --- |
| Balance | {data.get("ledger_balance"):,} KRW | 확인 필요 |
| Variance | {data.get("variance"):,} KRW | 경고 |

### 권장 조치
1. 변동 상위 계정을 Drilldown 하세요.
2. 미결 전표를 확인한 뒤 재실행하세요.
"""
        return {
            "markdown": markdown,
            "deep_links": [
                {
                    "label": "Manage Journal Entries",
                    "url": "#JournalEntry-manage?CompanyCode=1710",
                },
                {
                    "label": "Trial Balance",
                    "url": "#TrialBalance-display?CompanyCode=1710&FiscalPeriod=003/2026",
                },
            ],
        }
