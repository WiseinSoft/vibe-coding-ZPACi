sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/m/Button",
    "sap/m/Dialog",
    "sap/m/HBox",
    "sap/m/Input",
    "sap/m/Label",
    "sap/m/MessageToast",
    "sap/m/Panel",
    "sap/m/ScrollContainer",
    "sap/m/Select",
    "sap/m/Text",
    "sap/m/Title",
    "sap/m/Toolbar",
    "sap/m/ToolbarSpacer",
    "sap/m/VBox",
    "sap/ui/core/Item",
    "sap/ui/core/HTML",
    "zpaci/shell/plugin/services/ChatService",
    "zpaci/shell/plugin/utils/markdown",
  ],
  function (
    Controller,
    Button,
    Dialog,
    HBox,
    Input,
    Label,
    MessageToast,
    Panel,
    ScrollContainer,
    Select,
    Text,
    Title,
    Toolbar,
    ToolbarSpacer,
    VBox,
    Item,
    HTML,
    ChatService,
    Markdown
  ) {
    "use strict";

    return Controller.extend("zpaci.shell.plugin.controller.Plugin", {
      onInit: function () {
        this._isExpanded = false;
        this._isOpen = false;
        this._shellRoot = null;
        this._panel = null;
        this._launcher = null;
        this._messageBox = null;
        this._loadingText = null;
        this._input = null;
        this._sendButton = null;
        this._statusText = null;
        this._statusDot = null;
        this._lastHeartbeat = "없음";
        this._providerText = null;
        this._settingsDialog = null;
        this._providerSelect = null;
      },

      onAfterRendering: function () {
        if (this._shellRoot) {
          return;
        }
        this._renderFloatingWidget();
      },

      onExit: function () {
        if (this._panel) {
          this._panel.destroy();
          this._panel = null;
        }
        if (this._launcher) {
          this._launcher.destroy();
          this._launcher = null;
        }
        if (this._settingsDialog) {
          this._settingsDialog.destroy();
          this._settingsDialog = null;
        }
        if (this._shellRoot) {
          this._shellRoot.remove();
          this._shellRoot = null;
        }
      },

      _renderFloatingWidget: function () {
        var root = document.createElement("section");
        root.className = "zpaci-shell-root";

        var launcherContainer = document.createElement("div");
        launcherContainer.className = "zpaci-launcher-container";
        var panelContainer = document.createElement("div");
        panelContainer.className = "zpaci-panel-container zpaci-hidden";
        root.append(launcherContainer, panelContainer);

        document.body.appendChild(root);
        this._shellRoot = root;
        this._panelContainer = panelContainer;
        this._launcherContainer = launcherContainer;

        this._buildUi5Controls();
        this._setConnectionHealth("idle", "대기");
      },

      _buildUi5Controls: function () {
        var that = this;

        this._statusDot = new HTML({
          content: '<span class="zpaci-health-dot zpaci-health-neutral" title="마지막 상태 갱신: 없음"></span>',
        });
        this._statusText = new Text({ text: "상태: 대기" }).addStyleClass("zpaci-health-text");

        var leftHeader = new VBox({
          items: [
            new Title({ text: "Z-PACi", level: "H5" }),
            new Text({ text: "Period Close Copilot" }).addStyleClass("zpaci-subtitle"),
            new HBox({
              items: [this._statusDot, this._statusText],
              alignItems: "Center",
            }).addStyleClass("zpaci-health-row"),
            new Text({ text: "Provider: -"}).addStyleClass("zpaci-provider-text"),
          ],
        });
        this._providerText = leftHeader.getItems()[3];

        var settingsBtn = new Button({
          icon: "sap-icon://action-settings",
          type: "Transparent",
          press: this._openSettingsDialog.bind(this),
        });
        var expandBtn = new Button({
          icon: "sap-icon://full-screen",
          type: "Transparent",
          press: function () {
            that._toggleExpand();
            expandBtn.setIcon(that._isExpanded ? "sap-icon://exit-full-screen" : "sap-icon://full-screen");
          },
        });
        var closeBtn = new Button({
          icon: "sap-icon://decline",
          type: "Transparent",
          press: function () {
            that._togglePanel();
          },
        });

        var rightHeader = new HBox({
          items: [settingsBtn, expandBtn, closeBtn],
          alignItems: "Center",
        });

        var headerToolbar = new Toolbar({
          content: [leftHeader, new ToolbarSpacer(), rightHeader],
        }).addStyleClass("zpaci-header");

        this._messageBox = new VBox().addStyleClass("zpaci-message-list");
        this._appendAssistantMessage(
          "<p>마감 현황을 질문해 주세요. 5단계 오케스트레이션 흐름으로 결과를 보여드립니다.</p>"
        );

        this._loadingText = new Text({ text: "분석 중..." }).addStyleClass("zpaci-loading");
        this._loadingText.setVisible(false);

        this._scroll = new ScrollContainer({
          vertical: true,
          horizontal: false,
          content: [this._messageBox],
          height: "100%",
        }).addStyleClass("zpaci-scroll");

        var attachBtn = new Button({
          icon: "sap-icon://attachment",
          type: "Transparent",
          press: function () {
            // eslint-disable-next-line no-console
            console.log("[Z-PACi Shell Plugin] attach clicked");
          },
        });
        this._input = new Input({
          placeholder: "예: 1710 법인의 3월 결산 이상징후 요약해줘",
          width: "100%",
          liveChange: this._updateSendButtonState.bind(this),
          submit: this._onSend.bind(this),
        });
        var micBtn = new Button({
          icon: "sap-icon://microphone",
          type: "Transparent",
          press: function () {
            // eslint-disable-next-line no-console
            console.log("[Z-PACi Shell Plugin] mic clicked");
          },
        });
        this._sendButton = new Button({
          icon: "sap-icon://navigation-right-arrow",
          tooltip: "메시지 전송",
          type: "Emphasized",
          enabled: false,
          press: this._onSend.bind(this),
        }).addStyleClass("zpaci-send-icon");

        var footer = new HBox({
          items: [attachBtn, this._input, micBtn, this._sendButton],
          alignItems: "Center",
        }).addStyleClass("zpaci-footer");

        this._panel = new Panel({
          headerToolbar: headerToolbar,
          content: [this._scroll, this._loadingText, footer],
        }).addStyleClass("zpaci-panel");
        this._panel.placeAt(this._panelContainer);

        this._launcher = new Button({
          text: "Z-PACi",
          type: "Emphasized",
          press: this._togglePanel.bind(this),
        }).addStyleClass("zpaci-launcher");
        this._launcher.placeAt(this._launcherContainer);

        this._initializeProviderSettings();
        this._updateSendButtonState();
      },

      _toggleExpand: function () {
        if (!this._panelContainer || !this._isOpen) {
          return;
        }
        this._isExpanded = !this._isExpanded;
        this._panelContainer.classList.toggle("zpaci-expanded", this._isExpanded);
      },

      _togglePanel: function () {
        this._isOpen = !this._isOpen;
        this._panelContainer.classList.toggle("zpaci-hidden", !this._isOpen);
        this._launcherContainer.classList.toggle("zpaci-hidden", this._isOpen);
      },

      _onSend: async function () {
        var query = (this._input.getValue() || "").trim();
        if (!query) {
          return;
        }

        this._appendUserMessage(query);
        this._input.setValue("");
        this._updateSendButtonState();
        this._loadingText.setVisible(true);

        try {
          var result = await ChatService.runChatFlow({
            message: query,
            onStep: this._setLoadingText.bind(this),
            onHealth: this._onHealthUpdate.bind(this),
          });
          this._appendAssistantResponse(result);
        } catch (error) {
          MessageToast.show(error.message || "AI API 호출에 실패했습니다.");
        } finally {
          this._updateSendButtonState();
          this._loadingText.setVisible(false);
        }
      },

      _updateSendButtonState: function () {
        var hasText = !!(this._input && this._input.getValue() && this._input.getValue().trim());
        if (this._sendButton) {
          this._sendButton.setEnabled(hasText);
        }
      },

      _setLoadingText: function (text) {
        this._loadingText.setText(text);
      },

      _onHealthUpdate: function (payload) {
        this._setConnectionHealth(payload.state, payload.label);
      },

      _setConnectionHealth: function (state, label) {
        var classByState = {
          healthy: "zpaci-health-healthy",
          connecting: "zpaci-health-warning",
          reconnecting: "zpaci-health-warning",
          degraded: "zpaci-health-warning",
          offline: "zpaci-health-offline",
          idle: "zpaci-health-neutral",
        };
        this._lastHeartbeat = new Date().toLocaleTimeString("ko-KR", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        this._statusText.setText("상태: " + (label || "대기"));
        this._statusDot.setContent(
          '<span class="zpaci-health-dot ' +
            (classByState[state] || classByState.idle) +
            '" title="마지막 상태 갱신: ' +
            this._lastHeartbeat +
            '"></span>'
        );
      },

      _appendUserMessage: function (text) {
        this._messageBox.addItem(
          new HTML({
            content: '<div class="zpaci-message zpaci-message-user"><p>' + this._escapeHtml(text) + "</p></div>",
          })
        );
        this._scrollToBottom();
      },

      _appendAssistantMessage: function (htmlContent) {
        this._messageBox.addItem(
          new HTML({
            content: '<div class="zpaci-message zpaci-message-assistant">' + htmlContent + "</div>",
          })
        );
        this._scrollToBottom();
      },

      _appendAssistantResponse: function (result) {
        var sourceBadge = '<div class="zpaci-source">Source: ' + this._escapeHtml(result.providerLabel || result.source) + "</div>";

        var markdownHtml = Markdown.renderMarkdown(result.markdown || "");
        var links = (result.deepLinks || [])
          .map(function (link) {
            return (
              '<a class="zpaci-deeplink" href="' +
              link.url +
              '" target="_blank" rel="noreferrer">' +
              link.label +
              "</a>"
            );
          })
          .join("");

        this._appendAssistantMessage(sourceBadge + markdownHtml + '<div class="zpaci-link-row">' + links + "</div>");
      },

      _initializeProviderSettings: async function () {
        try {
          var providers = await ChatService.getProviderList();
          if (!providers.length) {
            return;
          }
          ChatService.setSelectedProvider(providers[0].id);
          this._providerText.setText("Provider: " + providers[0].label);
        } catch (error) {
          this._providerText.setText("Provider: 설정 필요");
        }
      },

      _openSettingsDialog: async function () {
        if (!this._settingsDialog) {
          this._providerSelect = new Select({ width: "100%" });
          this._settingsDialog = new Dialog({
            title: "AI Provider 설정",
            contentWidth: "360px",
            content: [
              new VBox({
                items: [
                  new Label({ text: "Provider 선택" }),
                  this._providerSelect,
                  new Text({
                    text: "API Key는 webapp/config/api-keys.json에서 관리됩니다.",
                  }).addStyleClass("sapUiTinyMarginTop"),
                ],
              }).addStyleClass("sapUiSmallMargin"),
            ],
            beginButton: new Button({
              text: "저장",
              type: "Emphasized",
              press: this._saveProviderSettings.bind(this),
            }),
            endButton: new Button({
              text: "닫기",
              press: function () {
                this._settingsDialog.close();
              }.bind(this),
            }),
          });
        }

        await this._refreshProviderSelectItems();
        this._settingsDialog.open();
      },

      _refreshProviderSelectItems: async function () {
        var providers = await ChatService.getProviderList();
        var selectedId = ChatService.getSelectedProvider();
        this._providerSelect.destroyItems();
        providers.forEach(function (provider) {
          this._providerSelect.addItem(
            new Item({
              key: provider.id,
              text: provider.label + (provider.model ? " (" + provider.model + ")" : ""),
            })
          );
        }, this);
        if (selectedId) {
          this._providerSelect.setSelectedKey(selectedId);
        } else if (providers.length) {
          this._providerSelect.setSelectedKey(providers[0].id);
        }
      },

      _saveProviderSettings: function () {
        var selectedProvider = this._providerSelect.getSelectedKey();
        var selectedItem = this._providerSelect.getSelectedItem();
        if (!selectedProvider) {
          MessageToast.show("Provider를 선택해 주세요.");
          return;
        }
        ChatService.setSelectedProvider(selectedProvider);
        this._providerText.setText("Provider: " + (selectedItem ? selectedItem.getText() : selectedProvider));
        this._settingsDialog.close();
        MessageToast.show("Provider 설정이 적용되었습니다.");
      },

      _escapeHtml: function (value) {
        return value
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;");
      },

      _scrollToBottom: function () {
        var that = this;
        setTimeout(function () {
          if (that._scroll) {
            that._scroll.scrollTo(0, 99999, 150);
          }
        }, 0);
      },
    });
  }
);
