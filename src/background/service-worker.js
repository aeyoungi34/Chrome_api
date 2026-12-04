importScripts("../shared/messages.js");

const PENDING_SELECTION_KEY = "pendingSelection";
let pendingSelectionWrite = Promise.resolve();

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => {
      console.error("ClipMind 패널 동작을 설정하지 못했습니다.", error);
    });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  if (message.type === ClipMindMessages.OPEN_SIDE_PANEL) {
    const tabId = sender.tab && sender.tab.id;
    const selectedText = message.selection && message.selection.selectedText;

    if (typeof tabId !== "number" || typeof selectedText !== "string") {
      sendResponse({
        ok: false,
        error: "선택한 텍스트를 확인할 수 없습니다. 웹페이지에서 다시 선택해 주세요."
      });
      return false;
    }

    let openPromise;
    try {
      openPromise = chrome.sidePanel.open({ tabId });
    } catch (error) {
      sendResponse({
        ok: false,
        error: "사이드 패널을 열지 못했습니다. 확장프로그램을 다시 시도해 주세요."
      });
      return false;
    }

    const pendingSelection = {
      selectionId: crypto.randomUUID(),
      selectedText,
      sourceUrl: sender.tab.url || "",
      pageTitle: sender.tab.title || ""
    };
    pendingSelectionWrite = chrome.storage.session.set({
      [PENDING_SELECTION_KEY]: pendingSelection
    });

    Promise.all([openPromise, pendingSelectionWrite]).then(
      () => sendResponse({ ok: true }),
      async (error) => {
        console.error("ClipMind 사이드 패널을 열거나 선택 내용을 전달하지 못했습니다.", error);
        try {
          await chrome.storage.session.remove(PENDING_SELECTION_KEY);
        } catch (cleanupError) {
          console.error("ClipMind 임시 선택 내용을 정리하지 못했습니다.", cleanupError);
        }
        sendResponse({
          ok: false,
          error: "사이드 패널을 열지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요."
        });
      }
    );
    return true;
  }

  if (message.type === ClipMindMessages.GET_PENDING_SELECTION) {
    pendingSelectionWrite.then(async () => {
      const stored = await chrome.storage.session.get(PENDING_SELECTION_KEY);
      const selection = stored[PENDING_SELECTION_KEY] || null;
      if (selection) {
        await chrome.storage.session.remove(PENDING_SELECTION_KEY);
      }
      sendResponse({ ok: true, selection });
    }).catch((error) => {
      console.error("ClipMind 선택 내용을 불러오지 못했습니다.", error);
      sendResponse({
        ok: false,
        error: "선택 내용을 불러오지 못했습니다. 웹페이지에서 다시 시도해 주세요."
      });
    });
    return true;
  }

  return false;
});
