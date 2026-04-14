sap.ui.define([], function () {
  "use strict";

  var STEP_MESSAGES = [
    "1/5 분석 중... (Intent & Context Understanding)",
    "2/5 파라미터 추출 중... (Parameter Extraction & Validation)",
    "3/5 액션 플래닝 중... (Action Planning)",
    "4/5 실행 준비 중... (Provider Routing)",
    "5/5 응답 생성 중... (Synthesis & Generation)",
  ];
  var STEP_ROTATE_MS = 520;
  var API_CONFIG_URL = "./config/api-keys.json";
  var _configCache = null;
  var _selectedProvider = null;

  /*
    Backend orchestration endpoint is intentionally disabled for now.
    Planned re-enable path (later):
      POST /backend/api/chat/stream
      POST /backend/api/chat
    Current phase routes requests directly to selected AI provider APIs.
  */

  function emitHealth(onHealth, state, label) {
    if (typeof onHealth === "function") {
      onHealth({ state: state, label: label });
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function loadConfig() {
    if (_configCache) {
      return _configCache;
    }
    var response = await fetch(API_CONFIG_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("API key config load failed: " + response.status);
    }
    _configCache = await response.json();
    _selectedProvider = _selectedProvider || _configCache.defaultProvider;
    return _configCache;
  }

  async function getProviderList() {
    var config = await loadConfig();
    return Object.keys(config.providers || {}).map(function (id) {
      var provider = config.providers[id];
      return {
        id: id,
        label: provider.label || id,
        model: provider.model || "",
      };
    });
  }

  function setSelectedProvider(providerId) {
    _selectedProvider = providerId;
  }

  function getSelectedProvider() {
    return _selectedProvider;
  }

  async function resolveProvider() {
    var config = await loadConfig();
    var providers = config.providers || {};
    var providerId = _selectedProvider || config.defaultProvider;
    var provider = providers[providerId];
    if (!provider) {
      throw new Error("선택된 Provider를 찾을 수 없습니다: " + providerId);
    }
    if (!provider.apiKey) {
      throw new Error("API Key가 비어 있습니다. config/api-keys.json을 설정해 주세요.");
    }
    return {
      id: providerId,
      label: provider.label || providerId,
      model: provider.model,
      apiKey: provider.apiKey,
      baseUrl: provider.baseUrl,
      endpoint: provider.endpoint || "",
    };
  }

  function buildSystemPrompt() {
    return (
      "You are Z-PACi, an SAP period-close copilot. " +
      "Return concise Korean markdown with: (1) summary bullets, (2) one small table, (3) next actions."
    );
  }

  async function callOpenAI(message, provider) {
    var endpoint = (provider.baseUrl || "https://api.openai.com/v1") + "/chat/completions";
    var response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + provider.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: provider.model || "gpt-4.1-mini",
        temperature: 0.2,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: message },
        ],
      }),
    });
    if (!response.ok) {
      throw new Error("OpenAI 호출 실패: " + response.status);
    }
    var payload = await response.json();
    return payload.choices && payload.choices[0] && payload.choices[0].message
      ? payload.choices[0].message.content
      : "";
  }

  async function callGroq(message, provider) {
    return callOpenAI(message, {
      baseUrl: provider.baseUrl || "https://api.groq.com/openai/v1",
      apiKey: provider.apiKey,
      model: provider.model || "llama-3.3-70b-versatile",
    });
  }

  async function callAnthropic(message, provider) {
    var endpoint = (provider.baseUrl || "https://api.anthropic.com") + "/v1/messages";
    var response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "x-api-key": provider.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: provider.model || "claude-3-5-haiku-latest",
        max_tokens: 1200,
        system: buildSystemPrompt(),
        messages: [{ role: "user", content: message }],
      }),
    });
    if (!response.ok) {
      throw new Error("Anthropic 호출 실패: " + response.status);
    }
    var payload = await response.json();
    return payload.content && payload.content[0] ? payload.content[0].text : "";
  }

  async function callGoogle(message, provider) {
    var baseUrl = provider.baseUrl || "https://generativelanguage.googleapis.com/v1beta/models";
    var model = provider.model || "gemini-1.5-flash";
    var endpoint = baseUrl + "/" + model + ":generateContent?key=" + encodeURIComponent(provider.apiKey);
    var response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemPrompt() }],
        },
        contents: [{ role: "user", parts: [{ text: message }] }],
      }),
    });
    if (!response.ok) {
      throw new Error("Google AI 호출 실패: " + response.status);
    }
    var payload = await response.json();
    return payload.candidates &&
      payload.candidates[0] &&
      payload.candidates[0].content &&
      payload.candidates[0].content.parts &&
      payload.candidates[0].content.parts[0]
      ? payload.candidates[0].content.parts[0].text
      : "";
  }

  async function callSelectedProvider(message, provider) {
    if (provider.id === "groq") {
      return callGroq(message, provider);
    }
    if (provider.id === "openai") {
      return callOpenAI(message, provider);
    }
    if (provider.id === "anthropic") {
      return callAnthropic(message, provider);
    }
    if (provider.id === "google") {
      return callGoogle(message, provider);
    }
    throw new Error("지원하지 않는 Provider입니다: " + provider.id);
  }

  function defaultDeepLinks() {
    return [
      { label: "Manage Journal Entries", url: "#JournalEntry-manage?CompanyCode=1710" },
      { label: "Trial Balance", url: "#TrialBalance-display?CompanyCode=1710&FiscalPeriod=003/2026" },
    ];
  }

  async function runChatFlow(params) {
    await loadConfig();

    var stepIndex = 0;
    params.onStep(STEP_MESSAGES[0]);
    emitHealth(params.onHealth, "connecting", "AI API 연결 준비 중");

    var stepTimer = setInterval(function () {
      stepIndex = (stepIndex + 1) % STEP_MESSAGES.length;
      params.onStep(STEP_MESSAGES[stepIndex]);
    }, STEP_ROTATE_MS);

    try {
      var provider = await resolveProvider();
      var markdown = await callSelectedProvider(params.message, provider);
      emitHealth(params.onHealth, "healthy", provider.label + " 연결됨");
      return {
        markdown: markdown || "응답이 비어 있습니다.",
        deepLinks: defaultDeepLinks(),
        source: provider.id,
        providerLabel: provider.label,
      };
    } catch (error) {
      emitHealth(params.onHealth, "offline", "AI API 호출 실패");
      throw error;
    } finally {
      clearInterval(stepTimer);
    }
  }

  return {
    runChatFlow: runChatFlow,
    getProviderList: getProviderList,
    setSelectedProvider: setSelectedProvider,
    getSelectedProvider: getSelectedProvider,
  };
});
