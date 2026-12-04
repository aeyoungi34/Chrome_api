(() => {
  const HOST_ID = "clipmind-selection-action-host";
  const BUTTON_LABEL = "요약하기";
  let host;
  let actionButton;
  let statusMessage;
  let selectionSnapshot = null;
  let lastLoggedSelection = null;

  function createAction() {
    host = document.createElement("div");
    host.id = HOST_ID;
    host.style.position = "fixed";
    host.style.zIndex = "2147483647";
    host.style.display = "none";
    host.style.margin = "0";
    host.style.padding = "0";

    const shadowRoot = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = `
      :host { all: initial; }
      .container {
        display: flex;
        align-items: center;
        gap: 8px;
        font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      button {
        border: 0;
        border-radius: 6px;
        padding: 8px 12px;
        background: #315c4b;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 2px 8px rgb(0 0 0 / 20%);
      }
      button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
      .status {
        max-width: 260px;
        border-radius: 6px;
        padding: 6px 8px;
        background: #fff;
        color: #202820;
        box-shadow: 0 2px 8px rgb(0 0 0 / 20%);
      }
      .status:empty { display: none; }
    `;

    const container = document.createElement("div");
    container.className = "container";
    actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.textContent = BUTTON_LABEL;
    actionButton.setAttribute("aria-label", "선택한 텍스트 요약하기");
    statusMessage = document.createElement("span");
    statusMessage.className = "status";
    statusMessage.setAttribute("role", "status");
    statusMessage.setAttribute("aria-live", "polite");

    actionButton.addEventListener("pointerdown", (event) => {
      event.preventDefault();
    });
    actionButton.addEventListener("click", openSidePanel);

    container.append(actionButton, statusMessage);
    shadowRoot.append(style, container);
    document.documentElement.append(host);
  }

  function hideAction() {
    if (host) {
      host.style.display = "none";
    }
    selectionSnapshot = null;
  }

  function updateAction() {
    const selection = window.getSelection();
    const selectedText = selection ? selection.toString().trim() : "";

    if (!selectedText || !selection.rangeCount) {
      lastLoggedSelection = null;
      hideAction();
      return;
    }

    if (selectedText !== lastLoggedSelection) {
      console.log("[ClipMind] 선택 텍스트 인식:", selectedText);
      lastLoggedSelection = selectedText;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      hideAction();
      return;
    }

    if (!host) {
      createAction();
    }

    selectionSnapshot = selectedText;
    statusMessage.textContent = "";
    host.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 120))}px`;
    host.style.top = `${Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 44))}px`;
    host.style.display = "block";
  }

  function openSidePanel() {
    if (!selectionSnapshot) {
      statusMessage.textContent = "텍스트를 다시 선택해 주세요.";
      return;
    }

    actionButton.disabled = true;
    statusMessage.textContent = "사이드 패널을 여는 중입니다.";
    chrome.runtime.sendMessage({
      type: ClipMindMessages.OPEN_SIDE_PANEL,
      selection: {
        selectedText: selectionSnapshot
      }
    }).then((response) => {
      if (!response || !response.ok) {
        statusMessage.textContent = response && response.error
          ? response.error
          : "사이드 패널을 열지 못했습니다. 다시 시도해 주세요.";
      } else {
        hideAction();
      }
    }).catch((error) => {
      console.error("ClipMind 사이드 패널 요청에 실패했습니다.", error);
      statusMessage.textContent = "사이드 패널을 열지 못했습니다. 확장프로그램을 다시 시도해 주세요.";
    }).finally(() => {
      actionButton.disabled = false;
    });
  }

  document.addEventListener("mouseup", () => window.setTimeout(updateAction, 0));
  document.addEventListener("keyup", updateAction);
})();
