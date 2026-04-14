import { runChatFlow } from "../services/chatService.js";
import { renderMarkdown } from "../utils/markdown.js";

function iconButton(icon, label, handler, extraClass = "") {
  const button = document.createElement("button");
  button.className = `icon-button ${extraClass}`.trim();
  button.setAttribute("type", "button");
  button.setAttribute("aria-label", label);
  button.innerText = icon;
  button.addEventListener("click", handler);
  return button;
}

function makeMessage(role, htmlContent) {
  const wrapper = document.createElement("div");
  wrapper.className = `message message-${role}`;
  wrapper.innerHTML = htmlContent;
  return wrapper;
}

function makeInlineLoading(text = "분석 중...") {
  const wrapper = document.createElement("div");
  wrapper.className = "inline-loading";
  wrapper.innerHTML = `
    <span class="inline-loading-icon"></span>
    <span class="inline-loading-text">${text}</span>
  `;
  return wrapper;
}

export function createChatWidget() {
  const root = document.createElement("section");
  root.className = "zpaci-widget theme-light";
  let currentTheme = "light";
  let currentLanguage = "ko";
  let currentHealthState = "idle";
  let currentHealthLabel = "대기";
  let lastHeartbeatLabel = "없음";

  const I18N = {
    ko: {
      subtitle: "Period Close Copilot",
      statusPrefix: "상태",
      idle: "대기",
      heartbeatPrefix: "마지막 상태 갱신",
      placeholder: "예: 1710 법인의 3월 결산 이상징후 요약해줘",
      intro: "마감 현황을 질문해 주세요. 5단계 오케스트레이션 흐름으로 결과를 보여드립니다.",
      settingsTitle: "설정",
      theme: "테마",
      light: "밝게",
      dark: "어둡게",
      language: "언어",
      korean: "KO : 한국어",
      english: "EN : 영어",
      loading: "분석 중...",
    },
    en: {
      subtitle: "Period Close Copilot",
      statusPrefix: "Status",
      idle: "Idle",
      heartbeatPrefix: "Last updated",
      placeholder: "e.g. summarize unusual signals for company code 1710 in Mar close",
      intro: "Ask about period-close status. Responses follow the 5-step orchestration flow.",
      settingsTitle: "Settings",
      theme: "Theme",
      light: "Light",
      dark: "Dark",
      language: "Language",
      korean: "KO : Korean",
      english: "EN : English",
      loading: "Analyzing...",
    },
  };
  const t = (key) => I18N[currentLanguage][key] || key;

  function translateHealthLabel(label) {
    if (currentLanguage === "ko") return label || t("idle");
    const map = {
      대기: "Idle",
      "실시간 연결됨": "Live connected",
      "동기 모드 응답": "Sync response",
      "Mock 모드": "Mock mode",
      "연결 상태 확인 중": "Checking connection",
      "AI API 호출 중": "Calling AI API",
      "AI API 연결됨": "AI API connected",
      "AI API 호출 실패": "AI API failed",
    };
    return map[label] || label || t("idle");
  }

  const header = document.createElement("header");
  header.className = "widget-header";

  const leftHeader = document.createElement("div");
  leftHeader.className = "header-left";
  leftHeader.innerHTML = `
    <div class="persona-icon">🤖</div>
    <div class="header-meta">
      <div class="header-title">Z-PACi</div>
      <div class="header-subtitle">Period Close Copilot</div>
      <div class="connection-health" aria-live="polite">
        <span class="health-dot health-dot-neutral"></span>
        <span class="health-text">상태: 대기</span>
      </div>
    </div>
  `;
  const healthDot = leftHeader.querySelector(".health-dot");
  const healthText = leftHeader.querySelector(".health-text");
  const HEALTH_CLASS_BY_STATE = {
    idle: "health-dot-neutral",
    connecting: "health-dot-warning",
    reconnecting: "health-dot-warning",
    degraded: "health-dot-warning",
    healthy: "health-dot-healthy",
    offline: "health-dot-offline",
  };

  function setConnectionHealth(state, label) {
    currentHealthState = state || "idle";
    currentHealthLabel = label || t("idle");
    const nextClass = HEALTH_CLASS_BY_STATE[state] || HEALTH_CLASS_BY_STATE.idle;
    healthDot.className = `health-dot ${nextClass}`;
    healthText.textContent = `${t("statusPrefix")}: ${translateHealthLabel(currentHealthLabel)}`;
    healthDot.title = `${t("heartbeatPrefix")}: ${lastHeartbeatLabel}`;
  }

  function updateHeartbeat(heartbeatAt) {
    if (!heartbeatAt) return;
    const date = new Date(heartbeatAt);
    if (Number.isNaN(date.getTime())) return;
    lastHeartbeatLabel = date.toLocaleTimeString("ko-KR", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    healthDot.title = `${t("heartbeatPrefix")}: ${lastHeartbeatLabel}`;
  }

  const rightHeader = document.createElement("div");
  rightHeader.className = "header-right";

  const settingsBtn = iconButton("⚙", "settings", () => {
    settingsPanel.classList.toggle("is-open");
  });
  const expandBtn = iconButton("⛶", "expand", () => {
    root.classList.toggle("is-expanded");
    expandBtn.textContent = root.classList.contains("is-expanded") ? "🗗" : "⛶";
  });
  const closeBtn = iconButton("✕", "close", () => {
    root.classList.add("is-collapsed");
  });

  rightHeader.append(settingsBtn, expandBtn, closeBtn);
  header.append(leftHeader, rightHeader);
  const settingsPanel = document.createElement("div");
  settingsPanel.className = "settings-panel";
  settingsPanel.innerHTML = `
    <div class="settings-title"></div>
    <div class="settings-group">
      <div class="settings-label settings-theme-label"></div>
      <div class="settings-row">
        <button type="button" class="settings-chip theme-chip" data-theme="light"></button>
        <button type="button" class="settings-chip theme-chip" data-theme="dark"></button>
      </div>
    </div>
    <div class="settings-group">
      <div class="settings-label settings-lang-label"></div>
      <div class="settings-row">
        <button type="button" class="settings-chip lang-chip" data-lang="ko"></button>
        <button type="button" class="settings-chip lang-chip" data-lang="en"></button>
      </div>
    </div>
  `;
  header.append(settingsPanel);

  const content = document.createElement("div");
  content.className = "widget-content";

  const messages = document.createElement("div");
  messages.className = "messages";
  const introMessage = makeMessage("assistant", `<p>${t("intro")}</p>`);
  messages.append(introMessage);

  content.append(messages);
  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      messages.scrollTop = messages.scrollHeight;
    });
  };

  const footer = document.createElement("form");
  footer.className = "widget-footer";
  const input = document.createElement("input");
  input.className = "chat-input";
  input.name = "message";
  input.placeholder = t("placeholder");
  input.required = true;

  const footerTop = document.createElement("div");
  footerTop.className = "widget-footer-top";
  footerTop.append(input);
  footer.append(footerTop);

  const launcher = document.createElement("button");
  launcher.className = "widget-launcher";
  launcher.type = "button";
  launcher.innerText = "Z-PACi";
  launcher.addEventListener("click", () => root.classList.remove("is-collapsed"));

  footer.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;

    messages.append(makeMessage("user", `<p>${query}</p>`));
    scrollToBottom();
    input.value = "";
    const loading = makeInlineLoading(t("loading"));
    messages.append(loading);
    scrollToBottom();

    try {
      const result = await runChatFlow({
        message: query,
        onStep: (stepText) => {
          const loadingTextNode = loading.querySelector(".inline-loading-text");
          if (loadingTextNode) {
            loadingTextNode.textContent = stepText;
          }
        },
        onHealth: ({ state, label, heartbeatAt }) => {
          updateHeartbeat(heartbeatAt);
          setConnectionHealth(state, label);
        },
      });

      const markdownHtml = renderMarkdown(result.markdown);
      const links = result.deepLinks
        .map(
          (link) =>
            `<a class="deeplink-button" href="${link.url}" target="_blank" rel="noreferrer">${link.label}</a>`
        )
        .join("");

      const sourceBadge =
        result.source === "backend-stream"
          ? `<div class="response-source">Source: Backend API (Stream)</div>`
          : result.source === "backend"
            ? `<div class="response-source">Source: Backend API</div>`
            : `<div class="response-source is-fallback">Source: Mock fallback</div>`;

      messages.append(
        makeMessage("assistant", `${sourceBadge}${markdownHtml}<div class="deeplink-row">${links}</div>`)
      );
      if (result.source === "backend-stream") {
        setConnectionHealth("healthy", "실시간 연결됨");
      } else if (result.source === "backend") {
        setConnectionHealth("degraded", "동기 모드 응답");
      } else {
        setConnectionHealth("offline", "Mock 모드");
      }
    } finally {
      loading.remove();
    }
    scrollToBottom();
  });

  root.append(header, content, footer, launcher);

  function updateSettingsUi() {
    settingsPanel.querySelector(".settings-title").textContent = t("settingsTitle");
    settingsPanel.querySelector(".settings-theme-label").textContent = t("theme");
    settingsPanel.querySelector(".settings-lang-label").textContent = t("language");
    settingsPanel.querySelector('.theme-chip[data-theme="light"]').textContent = t("light");
    settingsPanel.querySelector('.theme-chip[data-theme="dark"]').textContent = t("dark");
    settingsPanel.querySelector('.lang-chip[data-lang="ko"]').textContent = t("korean");
    settingsPanel.querySelector('.lang-chip[data-lang="en"]').textContent = t("english");

    settingsPanel.querySelectorAll(".theme-chip").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.theme === currentTheme);
    });
    settingsPanel.querySelectorAll(".lang-chip").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.lang === currentLanguage);
    });
  }

  function applyTheme(theme) {
    currentTheme = theme;
    root.classList.toggle("theme-dark", theme === "dark");
    root.classList.toggle("theme-light", theme !== "dark");
    updateSettingsUi();
  }

  function applyLanguage(lang) {
    currentLanguage = lang;
    leftHeader.querySelector(".header-subtitle").textContent = t("subtitle");
    input.placeholder = t("placeholder");
    if (introMessage && introMessage.parentNode) {
      const paragraph = introMessage.querySelector("p");
      if (paragraph) paragraph.textContent = t("intro");
    }
    setConnectionHealth(currentHealthState, currentHealthLabel);
    updateSettingsUi();
  }

  settingsPanel.querySelectorAll(".theme-chip").forEach((chip) => {
    chip.addEventListener("click", () => applyTheme(chip.dataset.theme));
  });
  settingsPanel.querySelectorAll(".lang-chip").forEach((chip) => {
    chip.addEventListener("click", () => applyLanguage(chip.dataset.lang));
  });

  document.addEventListener("click", (event) => {
    if (!settingsPanel.contains(event.target) && event.target !== settingsBtn) {
      settingsPanel.classList.remove("is-open");
    }
  });

  applyTheme("light");
  applyLanguage("ko");
  return root;
}
