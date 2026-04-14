export const STEP_MESSAGES = [
  "1/5 분석 중... (Intent & Context Understanding)",
  "2/5 파라미터 추출 중... (Parameter Extraction & Validation)",
  "3/5 액션 플래닝 중... (Action Planning)",
  "4/5 SAP 조회 중... (Data Retrieval)",
  "5/5 응답 생성 중... (Synthesis & Generation)",
];

const MOCK_MARKDOWN = `## 결산 요약

- **법인코드**: 1710
- **대상 기간**: 2026-03
- **총계정원장 잔액**: 94,820,000 KRW
- **전기 대비 차이**: -1,200,000 KRW

| KPI | 값 | 상태 |
| --- | ---: | --- |
| Trial Balance | 94,820,000 KRW | 검토 필요 |
| Variance | -1,200,000 KRW | 경고 |

### 다음 액션
1. 변동 상위 계정을 Drilldown 하세요.
2. 미결 전표를 처리한 후 재조회하세요.
`;

const DEEP_LINKS = [
  {
    label: "Manage Journal Entries",
    url: "#JournalEntry-manage?CompanyCode=1710",
  },
  {
    label: "Trial Balance",
    url: "#TrialBalance-display?CompanyCode=1710&FiscalPeriod=003/2026",
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runMockOrchestration(onStep) {
  for (const message of STEP_MESSAGES) {
    onStep(message);
    await sleep(900);
  }

  return {
    markdown: MOCK_MARKDOWN,
    deepLinks: DEEP_LINKS,
  };
}
