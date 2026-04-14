# Z-PACi Fiori Shell Plugin (UI5 Native)

이 디렉토리는 SAP Fiori Launchpad Shell Plugin 연결용 초기 골격입니다.

## 현재 동작

- Plugin 로드 시 우하단에 **UI5 Native 런처 버튼**을 생성합니다.
- 런처 클릭 시 `sap.m.Panel` 기반 챗봇 위젯이 열리고, 닫기 버튼으로 다시 최소화됩니다.
- 헤더에 설정/전체화면/닫기 아이콘, 연결 상태 점, 현재 Provider가 표시됩니다.
- 설정창에서 OpenAI/Anthropic/Google Gemini Provider를 선택할 수 있습니다.
- 입력 전송 시 선택된 AI Provider API로 직접 호출합니다.
- 응답은 Markdown 렌더링 + Fiori Deep Link 버튼 형태로 표시됩니다.

## 로컬 테스트 실행

1. UI5 개발 서버 실행 (`frontend/fiori-shell-plugin`):
   - `npm install`
   - `npm run start`
2. `webapp/config/api-keys.json`에 사용할 Provider API Key 입력
3. 브라우저에서 `http://localhost:8080/test.html` 접속

## 연동 포인트

- `webapp/config/api-keys.json`: 현재 단계 API Key 관리 파일
- `webapp/services/ChatService.js`: 선택된 Provider별 직접 호출
- `webapp/controller/Plugin.controller.js`: 설정창에서 Provider 선택
- `ui5.yaml`/`approuter/xs-app.json`: 백엔드 재연동 시 사용할 프록시/라우팅 (현재 비활성)
- `mta.yaml`: html5 앱 업로드 + approuter/xsuaa/destination 리소스 정의

## 다음 단계

1. API Key를 Backend OData에서 수신하도록 전환
2. Backend 오케스트레이터 재연동 (`/backend/api/chat/stream`)
3. FLP 대상 시스템에 맞게 앱 ID/배포 경로를 조정

## BTP 배포 (MTA)

1. `mta.yaml`의 `URL` 값을 실제 백엔드 URL로 변경
2. 빌드/배포
   - `npm install`
   - `npm run build`
   - `mbt build -p=cf -t mta_archives`
   - `cf deploy mta_archives/zpaci-shell-plugin_0.1.0.mtar`
3. FLP Content Manager에서 Shell Plugin 등록
