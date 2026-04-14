# Z-PACi Scaffold (Phase 2 - UI5 Native)

LLM-agnostic SAP 결산 자동화 에이전트의 초기 뼈대입니다.

## Structure

```
backend/
  app/
    adapters/
      llm_adapter.py
      mock_llm_adapter.py
    services/
      sap_proxy.py
    orchestrator/
      models.py
      zpaci_orchestrator.py
    api/
      routes.py
      schemas.py
    main.py
frontend/
  index.html
  src/
    components/ChatWidget.js
    services/chatService.js
    services/mockApi.js
    styles/main.css
    utils/markdown.js
  fiori-shell-plugin/
    README.md
    mta.yaml
    xs-security.json
    ui5.yaml
    ui5-deploy.yaml
    package.json
    approuter/
      package.json
      xs-app.json
    webapp/
      Component.js
      manifest.json
      config/api-keys.json
      services/ChatService.js
      utils/markdown.js
      css/widget.css
      test.html
      controller/Plugin.controller.js
      view/Plugin.view.xml
```

## Backend Run

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Frontend Run (Legacy JS Widget)

정적 서버로 `frontend/index.html`을 실행하면 됩니다.

예시:

```bash
cd frontend
python -m http.server 5173
```

## UI5 Native Plugin Run (Recommended)

`fiori-shell-plugin`이 현재 권장 UI입니다.

```bash
cd frontend/fiori-shell-plugin
npm install
npm run start
```

사전 준비:

- `frontend/fiori-shell-plugin/webapp/config/api-keys.json`에 사용할 AI Provider API Key 입력

브라우저에서:

- `http://localhost:8080/test.html`

그러면 우하단에 UI5 Native Z-PACi 런처가 보이고, 클릭 시 챗봇이 열립니다.

현재 단계에서는 `ChatService.js`가 선택된 AI Provider API를 직접 호출합니다.
백엔드 오케스트레이터 경로는 추후 재연동 예정이며 코드에 주석으로 남겨두었습니다.

## BTP Deploy (MTA)

```bash
cd frontend/fiori-shell-plugin
npm install
npm run build
mbt build -p=cf -t mta_archives
cf deploy mta_archives/zpaci-shell-plugin_0.1.0.mtar
```

- 배포 전 `frontend/fiori-shell-plugin/mta.yaml`의 `zpaci-backend` URL을 실제 백엔드로 바꿔야 합니다(백엔드 재연동 시).
- Shell Plugin 라우팅 규칙은 `frontend/fiori-shell-plugin/approuter/xs-app.json` 기준입니다.

## Connected Flow

1. 설정창에서 Provider(OpenAI/Anthropic/Google) 선택
2. `config/api-keys.json`의 API Key/모델 값을 로드
3. 프론트는 5단계 로딩 문구를 순차 표시
4. 선택된 AI Provider API 직접 호출
5. Markdown + Fiori Deep Link 렌더링

## Connection Health Indicator

- 위젯 헤더에 상태 점(녹/황/적)과 텍스트를 표시합니다.
- `healthy`: AI API 호출 정상
- `warning`: 호출 준비/진행 중
- `offline`: AI API 호출 실패
