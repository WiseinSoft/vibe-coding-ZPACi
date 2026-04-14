import { STEP_MESSAGES } from "./mockApi.js";

const STEP_ROTATE_MS = 520;
const API_CONFIG_URL = "./src/config/api-keys.json";

let cachedConfig = null;

function emitHealth(onHealth, state, label, meta = {}) {
  if (typeof onHealth === "function") {
    onHealth({ state, label, ...meta });
  }
}

async function loadConfig() {
  if (cachedConfig) return cachedConfig;
  const response = await fetch(API_CONFIG_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`API config load failed: ${response.status}`);
  }
  cachedConfig = await response.json();
  return cachedConfig;
}

function buildSystemPrompt() {
  return "You are Z-PACi, an SAP period-close copilot. Return concise Korean markdown with summary bullets, a small table, and next actions.";
}

async function callOpenAICompatible(message, provider) {
  const endpoint = `${provider.baseUrl}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: buildSystemPrompt() },
        { role: "user", content: message },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`AI API failed: ${response.status}`);
  }
  const payload = await response.json();
  return payload?.choices?.[0]?.message?.content || "";
}

async function callProvider(message) {
  const config = await loadConfig();
  const providerId = config.defaultProvider;
  const provider = config.providers?.[providerId];
  if (!provider) throw new Error(`Provider not found: ${providerId}`);
  if (!provider.apiKey) throw new Error("API key is empty in src/config/api-keys.json");
  if (providerId === "groq" || providerId === "openai") {
    const markdown = await callOpenAICompatible(message, provider);
    return {
      markdown: markdown || "응답이 비어 있습니다.",
      deepLinks: [
        { label: "Manage Journal Entries", url: "#JournalEntry-manage?CompanyCode=1710" },
        { label: "Trial Balance", url: "#TrialBalance-display?CompanyCode=1710&FiscalPeriod=003/2026" },
      ],
      source: providerId,
    };
  }
  throw new Error(`Unsupported provider: ${providerId}`);
}

export async function runChatFlow({ message, onStep, onHealth }) {
  let stepIndex = 0;
  onStep(STEP_MESSAGES[0]);
  emitHealth(onHealth, "connecting", "연결 상태 확인 중");

  const stepTimer = setInterval(() => {
    stepIndex = (stepIndex + 1) % STEP_MESSAGES.length;
    onStep(STEP_MESSAGES[stepIndex]);
  }, STEP_ROTATE_MS);

  try {
    emitHealth(onHealth, "connecting", "AI API 호출 중");
    const result = await callProvider(message);
    emitHealth(onHealth, "healthy", "AI API 연결됨");
    return result;
  } catch (error) {
    emitHealth(onHealth, "offline", "AI API 호출 실패");
    return {
      markdown: `## API 호출 오류\n\n- 오류: ${error.message}\n- \`src/config/api-keys.json\` 설정을 확인하세요.`,
      deepLinks: [],
      source: "error",
    };
  } finally {
    clearInterval(stepTimer);
  }
}
