const statusElement = document.querySelector("#status");
const selectionCountElement = document.querySelector("#selection-count");
const summarizeButton = document.querySelector("#summarize-button");
const aiStatusElement = document.querySelector("#ai-status");
const modelProgressElement = document.querySelector("#model-progress");
const summarySectionElement = document.querySelector("#summary-section");
const summaryOutputElement = document.querySelector("#summary-output");
const translationControlsElement = document.querySelector("#translation-controls");
const translateSummaryButton = document.querySelector("#translate-summary-button");
const translationProgressElement = document.querySelector("#translation-progress");
const translationStatusElement = document.querySelector("#translation-status");
const translationResultElement = document.querySelector("#translation-result");
const translationOutputElement = document.querySelector("#translation-output");
const saveSummaryButton = document.querySelector("#save-summary-button");
const saveStatusElement = document.querySelector("#save-status");
const summaryViewElement = document.querySelector("#summary-view");
const newSummaryToolbarElement = document.querySelector("#new-summary-toolbar");
const newSummaryButton = document.querySelector("#new-summary-button");
const savedViewElement = document.querySelector("#saved-view");
const searchResultsViewElement = document.querySelector("#search-results-view");
const summaryViewButton = document.querySelector("#summary-view-button");
const savedViewButton = document.querySelector("#saved-view-button");
const savedCountElement = document.querySelector("#saved-count");
const savedStatusElement = document.querySelector("#saved-status");
const savedListElement = document.querySelector("#saved-list");
const globalSearchInput = document.querySelector("#global-search-input");
const globalSearchClearButton = document.querySelector("#global-search-clear");
const searchResultsStatusElement = document.querySelector("#search-results-status");
const searchResultsListElement = document.querySelector("#search-results-list");
const summaryCategorySelect = document.querySelector("#summary-category");
const categoryManagerOpenButton = document.querySelector("#category-manager-open");
const categoryManagerDialog = document.querySelector("#category-manager-dialog");
const categoryManagerCloseButton = document.querySelector("#category-manager-close");
const categoryCreateForm = document.querySelector("#category-create-form");
const categorySubmitButton = document.querySelector("#category-submit-button");
const categoryNameInput = document.querySelector("#category-name-input");
const categoryManagerStatus = document.querySelector("#category-manager-status");
const categoryManagerList = document.querySelector("#category-manager-list");
const fileRenameDialog = document.querySelector("#file-rename-dialog");
const fileRenameForm = document.querySelector("#file-rename-form");
const fileNameInput = document.querySelector("#file-name-input");
const fileRenameCancelButton = document.querySelector("#file-rename-cancel");
const fileRenameStatus = document.querySelector("#file-rename-status");
const geminiSettingsDialog = document.querySelector("#gemini-settings-dialog");
const geminiSettingsCloseButton = document.querySelector("#gemini-settings-close");
const geminiApiKeyInput = document.querySelector("#gemini-api-key");
const geminiApiKeyToggleButton = document.querySelector("#gemini-api-key-toggle");
const geminiSaveKeyButton = document.querySelector("#gemini-save-key");
const geminiRemoveKeyButton = document.querySelector("#gemini-remove-key");
const geminiKeyStatusElement = document.querySelector("#gemini-key-status");
const geminiVerifyKeyButton = document.querySelector("#gemini-verify-key");
const geminiVerifyStatusElement = document.querySelector("#gemini-verify-status");
const geminiSubmitButton = document.querySelector("#gemini-submit");
const geminiSubmitStatusElement = document.querySelector("#gemini-submit-status");
const geminiPermissionButton = document.querySelector("#gemini-permission-button");
const geminiPermissionStatusElement = document.querySelector("#gemini-permission-status");
const geminiConsentInput = document.querySelector("#gemini-consent");
const GEMINI_API_KEY_STORAGE_KEY = "clipmindGeminiApiKey";
const GEMINI_API_ORIGIN = "https://generativelanguage.googleapis.com/*";
let selectedTextValue = "";
let selectedSourceUrl = "";
let selectedPageTitle = "";
let detectedLanguage = null;
let translationSourceSummary = "";
let savedSummaryIdForCurrentSelection = null;
let savedSummaryTextForCurrentSelection = "";
let selectionRevision = 0;
let lastSelectionId = null;
let lastDuplicateSelectionLogId = null;
let geminiApiKey = "";
let geminiPermissionGranted = false;
let geminiStorageReady = false;
let geminiSettingsPromise;
let geminiKeySavePromise = null;
let pendingGeminiSummaryRevision = null;
let savedSummaryForCurrentSelection = false;
let activeView = "summary";
let savedListRevision = 0;
let savedSummaries = [];
let savedFolders = [];
let savedSummariesLoaded = false;
let savedSummariesLoadFailed = false;
let savedSearchDiagnosticTimer = null;
let lastSavedSearchDiagnosticSignature = "";
let renamingSummaryId = null;
let editingFolderId = null;

function setAiStatus(message) {
  aiStatusElement.hidden = !message;
  aiStatusElement.textContent = message;
}

function getSafeSourceUrl(value) {
  if (typeof value !== "string" || !value) {
    return "";
  }

  try {
    const sourceUrl = new URL(value);
    if (sourceUrl.protocol === "http:" || sourceUrl.protocol === "https:") {
      return sourceUrl.href;
    }
  } catch (error) {
    console.debug("[ClipMind:summary]", {
      event: "source-url-rejected",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
  }
  return "";
}

function displaySummary(summary) {
  const trimmedSummary = summary.trim();
  if (translationSourceSummary !== trimmedSummary) {
    clearTranslation();
  }
  summaryOutputElement.value = trimmedSummary;
  summarySectionElement.hidden = false;
  translationControlsElement.hidden = detectedLanguage !== "en";
  translateSummaryButton.disabled = false;
  saveSummaryButton.hidden = false;
  saveSummaryButton.disabled = false;
  saveStatusElement.textContent = "";
}

function clearTranslation(message) {
  translationSourceSummary = "";
  translationOutputElement.value = "";
  translationResultElement.hidden = true;
  translationProgressElement.hidden = true;
  translationProgressElement.value = 0;
  translationStatusElement.textContent = message || "";
  translateSummaryButton.textContent = "한국어로 번역";
}

summaryOutputElement.addEventListener("input", () => {
  if (translationSourceSummary && translationSourceSummary !== summaryOutputElement.value.trim()) {
    clearTranslation("요약문이 바뀌었습니다. 번역을 다시 생성해 주세요.");
  }
});

function updateVisibleView() {
  const hasSearchQuery = Boolean(globalSearchInput.value.trim());
  const isSavedView = activeView === "saved";
  summaryViewElement.hidden = hasSearchQuery || isSavedView;
  savedViewElement.hidden = hasSearchQuery || !isSavedView;
  searchResultsViewElement.hidden = !hasSearchQuery;
}

function updateActiveView(view) {
  activeView = view;
  const isSavedView = view === "saved";
  updateVisibleView();
  summaryViewButton.setAttribute("aria-pressed", String(!isSavedView));
  savedViewButton.setAttribute("aria-pressed", String(isSavedView));
  console.debug("[ClipMind:storage]", {
    event: "view-selected",
    view
  });
  if (isSavedView) {
    void loadSavedSummaries();
  }
}

function populateCategoryControls() {
  const summaryValue = summaryCategorySelect.value;

  summaryCategorySelect.replaceChildren();
  const noCategoryOption = document.createElement("option");
  noCategoryOption.value = "";
  noCategoryOption.textContent = "카테고리 없음";
  summaryCategorySelect.append(noCategoryOption);

  for (const folder of savedFolders) {
    const option = document.createElement("option");
    option.value = folder.id;
    option.textContent = folder.name;
    summaryCategorySelect.append(option);
  }

  summaryCategorySelect.value = [...summaryCategorySelect.children]
    .some((option) => option.value === summaryValue)
    ? summaryValue
    : "";
}

function renderCategoryManager() {
  categoryManagerList.replaceChildren();
  if (savedFolders.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "selection-count";
    emptyMessage.textContent = "만든 카테고리가 없습니다.";
    categoryManagerList.append(emptyMessage);
    return;
  }

  for (const folder of savedFolders) {
    const row = document.createElement("div");
    row.className = "category-manager-row";
    const name = document.createElement("span");
    name.textContent = folder.name;
    const actions = document.createElement("div");
    actions.className = "category-manager-actions";

    const renameButton = document.createElement("button");
    renameButton.type = "button";
    renameButton.textContent = "이름 변경";
    renameButton.addEventListener("click", () => {
      void renameSavedFolder(folder);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "삭제";
    deleteButton.addEventListener("click", () => {
      void deleteSavedFolder(folder, deleteButton);
    });
    actions.append(renameButton, deleteButton);
    row.append(name, actions);
    categoryManagerList.append(row);
  }
}

function getSavedSearchTerms(query) {
  return query
    .normalize("NFC")
    .toLocaleLowerCase("ko-KR")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function createSearchHighlightPattern(terms) {
  if (terms.length === 0) {
    return null;
  }

  const alternatives = [...terms]
    .sort((first, second) => second.length - first.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(alternatives.join("|"), "giu");
}

function getHighlightedTextParts(value, matcher) {
  if (!matcher) {
    return [{ text: value, highlighted: false }];
  }

  const normalizedValue = value.normalize("NFC");
  const parts = [];
  let lastIndex = 0;

  for (const match of normalizedValue.matchAll(matcher)) {
    const matchIndex = match.index;
    if (matchIndex > lastIndex) {
      parts.push({
        text: normalizedValue.slice(lastIndex, matchIndex),
        highlighted: false
      });
    }
    parts.push({
      text: match[0],
      highlighted: true
    });
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < normalizedValue.length) {
    parts.push({
      text: normalizedValue.slice(lastIndex),
      highlighted: false
    });
  }
  return parts.length > 0 ? parts : [{ text: value, highlighted: false }];
}

function renderHighlightedText(element, value, matcher) {
  const parts = getHighlightedTextParts(value, matcher);
  if (parts.length === 1 && !parts[0].highlighted) {
    element.textContent = parts[0].text;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const part of parts) {
    if (part.highlighted) {
      const mark = document.createElement("mark");
      mark.className = "search-highlight";
      mark.textContent = part.text;
      fragment.append(mark);
    } else {
      fragment.append(document.createTextNode(part.text));
    }
  }
  element.replaceChildren(fragment);
}

function getSavedSearchResults(items, terms) {
  if (terms.length === 0) {
    return items;
  }

  return items.filter((item) => {
    const searchableText = [
      item.pageTitle,
      item.fileName,
      item.summary,
      item.translation,
      item.sourceUrl
    ]
      .filter((value) => typeof value === "string")
      .join(" ")
      .normalize("NFC")
      .toLocaleLowerCase("ko-KR");
    return terms.every((term) => searchableText.includes(term));
  });
}

function renderGlobalSearchResults(items, query) {
  searchResultsListElement.replaceChildren();
  const searchTerms = getSavedSearchTerms(query);
  const matchingItems = getSavedSearchResults(items, searchTerms);
  const searchHighlightPattern = createSearchHighlightPattern(searchTerms);
  if (matchingItems.length === 0) {
    searchResultsStatusElement.textContent = "검색 결과가 없습니다. 다른 키워드로 검색해 보세요.";
    return 0;
  }

  searchResultsStatusElement.textContent =
    `${matchingItems.length.toLocaleString("ko-KR")}개의 검색 결과`;

  for (const item of matchingItems) {
    const result = document.createElement("article");
    result.className = "search-result-card";

    const category = savedFolders.find((folder) => folder.id === item.folderId);
    const categoryLabel = document.createElement("p");
    categoryLabel.className = "search-result-category";
    categoryLabel.textContent = category ? category.name : "카테고리 없음";
    result.append(categoryLabel);

    const title = document.createElement("h3");
    title.className = "search-result-title";
    renderHighlightedText(title, item.pageTitle || item.fileName || "제목 없음", searchHighlightPattern);
    result.append(title);

    if (item.fileName && item.fileName !== item.pageTitle) {
      const fileName = document.createElement("p");
      fileName.className = "saved-item-file-name";
      fileName.append(document.createTextNode("파일명: "));
      const fileNameValue = document.createElement("span");
      renderHighlightedText(fileNameValue, item.fileName, searchHighlightPattern);
      fileName.append(fileNameValue);
      result.append(fileName);
    }

    const summary = document.createElement("p");
    summary.className = "search-result-body";
    renderHighlightedText(summary, item.summary, searchHighlightPattern);
    result.append(summary);

    if (item.translation) {
      const translationLabel = document.createElement("p");
      translationLabel.className = "search-result-translation-label";
      translationLabel.textContent = "한국어 번역";
      const translation = document.createElement("p");
      translation.className = "search-result-body";
      renderHighlightedText(translation, item.translation, searchHighlightPattern);
      result.append(translationLabel, translation);
    }

    if (item.sourceUrl) {
      const sourceUrl = getSafeSourceUrl(item.sourceUrl);
      if (sourceUrl) {
        const sourceLink = document.createElement("a");
        sourceLink.className = "search-result-link";
        sourceLink.href = sourceUrl;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        sourceLink.textContent = "원문 페이지 열기";
        result.append(sourceLink);
      }
    }

    searchResultsListElement.append(result);
  }
  return matchingItems.length;
}

function renderSavedSummaries(items) {
  savedListElement.replaceChildren();
  savedSummaries = items;
  if (items.length === 0) {
    savedStatusElement.textContent = "저장한 요약이 없습니다. 요약 화면에서 결과를 저장해 주세요.";
  } else {
    savedStatusElement.textContent = `${items.length.toLocaleString("ko-KR")}개의 요약이 저장되어 있습니다.`;
  }

  const categories = savedFolders.map((folder) => ({
    name: folder.name,
    items: items.filter((item) => item.folderId === folder.id)
  }));
  const uncategorizedItems = items.filter((item) => !item.folderId);
  if (uncategorizedItems.length > 0) {
    categories.push({
      name: "카테고리 없음",
      items: uncategorizedItems
    });
  }

  for (const category of categories) {
    const categoryDetails = document.createElement("details");
    categoryDetails.className = "saved-category";
    const categoryTitle = document.createElement("summary");
    categoryTitle.className = "saved-category-title";
    categoryTitle.textContent = category.name;
    const categoryItems = document.createElement("div");
    categoryItems.className = "saved-category-items";

    categoryDetails.append(categoryTitle, categoryItems);
    categoryDetails.addEventListener("toggle", () => {
      console.debug("[ClipMind:storage]", {
        event: "saved-category-disclosure-toggled",
        expanded: categoryDetails.open,
        itemCount: category.items.length
      });
    });

    for (const item of category.items) {
      const itemDetails = document.createElement("details");
      itemDetails.className = "saved-item-details";
      const itemTitle = document.createElement("summary");
      itemTitle.className = "saved-item-title";
      itemTitle.textContent = item.pageTitle || item.fileName || "제목 없음";

      const itemContent = document.createElement("div");
      itemContent.className = "saved-item-content";
      if (item.fileName && item.fileName !== item.pageTitle) {
        const fileName = document.createElement("p");
        fileName.className = "saved-item-file-name";
        fileName.textContent = `파일명: ${item.fileName}`;
        itemContent.append(fileName);
      }

      const summaryText = document.createElement("p");
      summaryText.className = "saved-item-summary";
      summaryText.textContent = item.summary;
      itemContent.append(summaryText);

      if (item.translation) {
        const translationLabel = document.createElement("p");
        translationLabel.className = "saved-item-meta";
        translationLabel.textContent = "한국어 번역";
        const translationText = document.createElement("p");
        translationText.className = "saved-item-summary";
        translationText.textContent = item.translation;
        itemContent.append(translationLabel, translationText);
      }

      const metadata = document.createElement("p");
      metadata.className = "saved-item-meta";
      const createdAt = new Date(item.createdAt);
      const parts = [item.summaryLang.toUpperCase()];
      if (!Number.isNaN(createdAt.getTime())) {
        parts.push(createdAt.toLocaleString("ko-KR"));
      }
      metadata.textContent = parts.join(" · ");
      itemContent.append(metadata);

      if (item.sourceUrl) {
        const sourceUrl = getSafeSourceUrl(item.sourceUrl);
        if (sourceUrl) {
          const sourceLink = document.createElement("a");
          sourceLink.href = sourceUrl;
          sourceLink.target = "_blank";
          sourceLink.rel = "noopener noreferrer";
          sourceLink.textContent = "원문 페이지 열기";
          itemContent.append(sourceLink);
        }
      }

      const actions = document.createElement("div");
      actions.className = "saved-item-actions";
      const categorySelect = document.createElement("select");
      categorySelect.className = "saved-item-category";
      categorySelect.setAttribute("aria-label", "요약 카테고리");
      const noCategoryOption = document.createElement("option");
      noCategoryOption.value = "";
      noCategoryOption.textContent = "카테고리 없음";
      categorySelect.append(noCategoryOption);
      for (const folder of savedFolders) {
        const option = document.createElement("option");
        option.value = folder.id;
        option.textContent = folder.name;
        categorySelect.append(option);
      }
      categorySelect.value = item.folderId || "";
      categorySelect.addEventListener("change", () => {
        void updateSavedSummaryCategory(item.id, categorySelect.value, categorySelect);
      });

      const renameButton = document.createElement("button");
      renameButton.type = "button";
      renameButton.className = "secondary-button";
      renameButton.textContent = "파일 이름 변경";
      renameButton.addEventListener("click", () => {
        openFileRenameDialog(item);
      });
      actions.append(categorySelect, renameButton);

      if (item.summaryLang === "en") {
        const translationStatus = document.createElement("span");
        translationStatus.className = "selection-count";
        const translateButton = document.createElement("button");
        translateButton.type = "button";
        translateButton.className = "secondary-button";
        translateButton.textContent = item.translation ? "번역 다시 하기" : "번역하기";
        translateButton.addEventListener("click", () => {
          void translateSavedSummary(item, translateButton, translationStatus);
        });
        actions.append(translateButton, translationStatus);
      }

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete-saved-button";
      deleteButton.textContent = "삭제";
      deleteButton.setAttribute("aria-label", "저장한 요약 삭제");
      deleteButton.addEventListener("click", () => {
        void deleteSavedSummary(item.id, deleteButton);
      });
      actions.append(deleteButton);

      itemDetails.append(itemTitle, itemContent, actions);
      itemDetails.addEventListener("toggle", () => {
        console.debug("[ClipMind:storage]", {
          event: "saved-summary-disclosure-toggled",
          expanded: itemDetails.open
        });
      });
      categoryItems.append(itemDetails);
    }

    savedListElement.append(categoryDetails);
  }
}

function scheduleSavedSearchDiagnostic(query, resultCount) {
  if (savedSearchDiagnosticTimer !== null) {
    window.clearTimeout(savedSearchDiagnosticTimer);
  }

  const queryCharacterCount = Array.from(query).length;
  const status = !query
    ? "cleared"
    : savedSummariesLoadFailed
      ? "failure"
      : !savedSummariesLoaded
        ? "processing"
        : resultCount > 0
          ? "success"
          : "no-results";
  const signature = `${status}:${queryCharacterCount}:${resultCount}:${savedSummaries.length}`;
  savedSearchDiagnosticTimer = window.setTimeout(() => {
    if (signature !== lastSavedSearchDiagnosticSignature) {
      console.debug("[ClipMind:search]", {
        event: "global-search-rendered",
        status,
        queryCharacterCount,
        resultCount,
        itemCount: savedSummaries.length
      });
      lastSavedSearchDiagnosticSignature = signature;
    }
    savedSearchDiagnosticTimer = null;
  }, 350);
}

function handleGlobalSearchInput() {
  const query = globalSearchInput.value.trim();
  globalSearchClearButton.hidden = !query;
  updateVisibleView();
  let resultCount = 0;

  if (!query) {
    searchResultsStatusElement.textContent = "";
    searchResultsListElement.replaceChildren();
    if (activeView === "saved" && savedSummariesLoaded) {
      renderSavedSummaries(savedSummaries);
    }
  } else if (savedSummariesLoadFailed) {
    searchResultsStatusElement.textContent = "저장한 요약을 불러오지 못했습니다. 저장소 상태를 확인해 주세요.";
  } else if (!savedSummariesLoaded) {
    searchResultsStatusElement.textContent = "저장한 요약을 불러오는 중입니다.";
  } else {
    resultCount = renderGlobalSearchResults(savedSummaries, query);
  }

  scheduleSavedSearchDiagnostic(query, resultCount);
}

globalSearchInput.addEventListener("input", handleGlobalSearchInput);
globalSearchClearButton.addEventListener("click", () => {
  globalSearchInput.value = "";
  handleGlobalSearchInput();
  globalSearchInput.focus();
});

async function translateSavedSummary(item, button, status) {
  button.disabled = true;
  status.textContent = "저장된 요약을 번역하고 있습니다.";
  console.debug("[ClipMind:translation]", {
    event: "saved-translation-started",
    status: "processing",
    characterCount: Array.from(item.summary).length
  });
  try {
    const translation = await ClipMindTranslator.translate(item.summary, (progress) => {
      const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100);
      status.textContent = `번역 모델을 준비하고 있습니다 (${percent}%).`;
    });
    await ClipMindStorage.updateSummary(item.id, { translation });
    console.debug("[ClipMind:translation]", {
      event: "saved-translation-persisted",
      status: "success",
      translationCharacterCount: Array.from(translation).length
    });
    await loadSavedSummaries();
  } catch (error) {
    console.debug("[ClipMind:translation]", {
      event: "saved-translation-failed",
      status: "failure",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    status.textContent = error instanceof Error && error.name.startsWith("ClipMindTranslation")
      ? error.message
      : "번역하지 못했습니다. 다시 시도해 주세요.";
    button.disabled = false;
  }
}

function openFileRenameDialog(item) {
  renamingSummaryId = item.id;
  fileNameInput.value = item.fileName || item.pageTitle || "저장한 요약";
  fileRenameStatus.textContent = "";
  fileRenameDialog.showModal();
  fileNameInput.focus();
  fileNameInput.select();
}

fileRenameCancelButton.addEventListener("click", () => fileRenameDialog.close());
fileRenameDialog.addEventListener("close", () => {
  renamingSummaryId = null;
});
fileRenameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!renamingSummaryId) {
    fileRenameStatus.textContent = "이름을 바꿀 저장 항목이 없습니다.";
    return;
  }

  const summaryId = renamingSummaryId;
  const submitButton = fileRenameForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  try {
    await ClipMindStorage.updateSummary(summaryId, {
      fileName: fileNameInput.value
    });
    console.debug("[ClipMind:storage]", {
      event: "saved-summary-renamed"
    });
    fileRenameDialog.close();
    await loadSavedSummaries();
  } catch (error) {
    console.debug("[ClipMind:storage]", {
      event: "saved-summary-rename-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    fileRenameStatus.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "파일 이름을 변경하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    submitButton.disabled = false;
  }
});

async function updateSavedSummaryCategory(id, folderId, select) {
  select.disabled = true;
  try {
    await ClipMindStorage.updateSummary(id, {
      folderId: folderId || null
    });
    console.debug("[ClipMind:storage]", {
      event: "saved-summary-category-updated",
      categoryAssigned: Boolean(folderId)
    });
    await loadSavedSummaries();
  } catch (error) {
    console.debug("[ClipMind:storage]", {
      event: "saved-summary-category-update-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    savedStatusElement.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "카테고리를 변경하지 못했습니다. 다시 시도해 주세요.";
    const item = savedSummaries.find((savedItem) => savedItem.id === id);
    select.value = item ? item.folderId || "" : "";
    select.disabled = false;
  }
}

categoryManagerOpenButton.addEventListener("click", () => {
  editingFolderId = null;
  categoryNameInput.value = "";
  categorySubmitButton.textContent = "카테고리 추가";
  categoryManagerStatus.textContent = "카테고리는 1단계로 관리됩니다.";
  renderCategoryManager();
  categoryManagerDialog.showModal();
  categoryNameInput.focus();
});

categoryManagerCloseButton.addEventListener("click", () => categoryManagerDialog.close());
categoryManagerDialog.addEventListener("close", () => {
  editingFolderId = null;
  categoryCreateForm.reset();
  categorySubmitButton.textContent = "카테고리 추가";
});

categoryCreateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  categorySubmitButton.disabled = true;
  categoryManagerStatus.textContent = editingFolderId
    ? "카테고리 이름을 변경하고 있습니다."
    : "카테고리를 만들고 있습니다.";
  try {
    if (editingFolderId) {
      await ClipMindStorage.renameFolder(editingFolderId, categoryNameInput.value);
    } else {
      await ClipMindStorage.createFolder({
        name: categoryNameInput.value
      });
    }
    console.debug("[ClipMind:storage]", {
      event: editingFolderId ? "category-name-updated" : "category-created",
      depth: 1
    });
    editingFolderId = null;
    categoryNameInput.value = "";
    categorySubmitButton.textContent = "카테고리 추가";
    categoryManagerStatus.textContent = "카테고리를 저장했습니다.";
    await loadSavedSummaries();
    renderCategoryManager();
  } catch (error) {
    console.debug("[ClipMind:storage]", {
      event: "category-save-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    categoryManagerStatus.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "카테고리를 저장하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    categorySubmitButton.disabled = false;
  }
});

function renameSavedFolder(folder) {
  editingFolderId = folder.id;
  categoryNameInput.value = folder.name;
  categorySubmitButton.textContent = "이름 변경 저장";
  categoryManagerStatus.textContent = "카테고리 이름을 변경합니다.";
  categoryManagerDialog.showModal();
  categoryNameInput.focus();
  categoryNameInput.select();
}

async function deleteSavedFolder(folder, button) {
  if (!window.confirm("이 카테고리를 삭제할까요? 저장된 요약이 있으면 먼저 다른 카테고리로 이동해야 합니다.")) {
    return;
  }
  button.disabled = true;
  categoryManagerStatus.textContent = "카테고리를 삭제하고 있습니다.";
  try {
    await ClipMindStorage.deleteFolder(folder.id);
    console.debug("[ClipMind:storage]", {
      event: "category-removed"
    });
    await loadSavedSummaries();
    renderCategoryManager();
    categoryManagerStatus.textContent = "카테고리를 삭제했습니다.";
  } catch (error) {
    console.debug("[ClipMind:storage]", {
      event: "category-delete-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    categoryManagerStatus.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "카테고리를 삭제하지 못했습니다. 다시 시도해 주세요.";
    button.disabled = false;
  }
}

async function deleteSavedSummary(id, button) {
  if (!window.confirm("이 저장 요약을 삭제할까요? 삭제 후에는 복구할 수 없습니다.")) {
    return;
  }

  button.disabled = true;
  savedStatusElement.textContent = "요약을 삭제하고 있습니다.";
  try {
    await ClipMindStorage.deleteSummary(id);
    console.debug("[ClipMind:storage]", {
      event: "saved-summary-removed"
    });
    await loadSavedSummaries();
  } catch (error) {
    console.debug("[ClipMind:storage]", {
      event: "summary-delete-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    savedStatusElement.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "요약을 삭제하지 못했습니다. 저장소 상태를 확인한 뒤 다시 시도해 주세요.";
    button.disabled = false;
  }
}

async function loadSavedSummaries() {
  const requestRevision = ++savedListRevision;
  savedStatusElement.textContent = "저장한 요약을 불러오는 중입니다.";
  try {
    const [items, folders] = await Promise.all([
      ClipMindStorage.getSummaries(),
      ClipMindStorage.getFolders()
    ]);
    if (requestRevision !== savedListRevision) {
      return;
    }
    savedSummariesLoaded = true;
    savedSummariesLoadFailed = false;
    savedFolders = folders;
    populateCategoryControls();
    renderCategoryManager();
    savedCountElement.textContent = items.length.toLocaleString("ko-KR");
    renderSavedSummaries(items);
    const query = globalSearchInput.value.trim();
    if (query) {
      const resultCount = renderGlobalSearchResults(items, query);
      scheduleSavedSearchDiagnostic(query, resultCount);
    }
  } catch (error) {
    if (requestRevision !== savedListRevision) {
      return;
    }
    savedSummariesLoadFailed = true;
    console.debug("[ClipMind:storage]", {
      event: "summaries-load-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    savedStatusElement.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "저장한 요약을 불러오지 못했습니다. 저장소 상태를 확인해 주세요.";
    if (globalSearchInput.value.trim()) {
      searchResultsStatusElement.textContent = "저장한 요약을 불러오지 못했습니다. 저장소 상태를 확인해 주세요.";
      scheduleSavedSearchDiagnostic(globalSearchInput.value.trim(), 0);
    }
  }
}

async function refreshSavedSummaryCount() {
  try {
    const [items, folders] = await Promise.all([
      ClipMindStorage.getSummaries(),
      ClipMindStorage.getFolders()
    ]);
    savedSummaries = items;
    savedSummariesLoaded = true;
    savedSummariesLoadFailed = false;
    savedFolders = folders;
    populateCategoryControls();
    renderCategoryManager();
    savedCountElement.textContent = items.length.toLocaleString("ko-KR");
    const query = globalSearchInput.value.trim();
    if (query) {
      const resultCount = renderGlobalSearchResults(items, query);
      scheduleSavedSearchDiagnostic(query, resultCount);
    } else if (activeView === "saved") {
      renderSavedSummaries(items);
    }
  } catch (error) {
    savedSummariesLoadFailed = true;
    console.debug("[ClipMind:storage]", {
      event: "saved-count-refresh-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    if (activeView === "saved") {
      savedStatusElement.textContent = "저장 개수를 확인하지 못했습니다. 저장한 요약을 다시 불러와 주세요.";
    }
    if (globalSearchInput.value.trim()) {
      searchResultsStatusElement.textContent = "저장한 요약을 불러오지 못했습니다. 저장소 상태를 확인해 주세요.";
      scheduleSavedSearchDiagnostic(globalSearchInput.value.trim(), 0);
    }
  }
}

function openGeminiSettings() {
  if (!geminiSettingsDialog.open) {
    geminiSettingsDialog.showModal();
  }
}

function resetGeminiApiKeyVisibility() {
  geminiApiKeyInput.type = "password";
  geminiApiKeyToggleButton.textContent = "키 보기";
  geminiApiKeyToggleButton.setAttribute("aria-pressed", "false");
}

function showSummaryError(error) {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  console.debug("[ClipMind:summary]", {
    event: errorName === "UnsupportedSummarizerLanguageError" ? "language-unsupported" : "failed",
    errorName,
    language: detectedLanguage
  });
  if (error && error.name === "NotAllowedError") {
    setAiStatus("모델을 시작하지 못했습니다. 다시 버튼을 눌러 다운로드와 요약을 시도해 주세요.");
    return;
  }
  if (error && error.name === "NetworkError") {
    setAiStatus("모델을 다운로드하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    return;
  }
  if (error && error.name === "NotSupportedError") {
    setAiStatus("현재 요약 모델이 이 언어를 지원하지 않습니다. 다른 언어의 텍스트를 선택해 주세요.");
    return;
  }
  setAiStatus(error instanceof Error && error.name === "Error"
    ? error.message
    : "요약 처리에 실패했습니다. Chrome과 모델 상태를 확인한 뒤 다시 시도해 주세요.");
}

function showSelection(selection) {
  if (!selection || typeof selection.selectedText !== "string") {
    if (!selectedTextValue) {
      statusElement.textContent = "웹페이지에서 텍스트를 선택하고 요약하기 버튼을 눌러 시작하세요.";
      summarizeButton.hidden = true;
    }
    return;
  }

  if (
    typeof selection.selectionId === "string" &&
    selection.selectionId === lastSelectionId
  ) {
    if (selection.selectionId !== lastDuplicateSelectionLogId) {
      lastDuplicateSelectionLogId = selection.selectionId;
      console.debug("[ClipMind:summary]", {
        event: "duplicate-selection-ignored"
      });
    }
    return;
  }

  const selectedText = selection.selectedText;
  const characterCount = Array.from(selectedText).length;
  selectionRevision += 1;
  if (geminiSettingsDialog.open) {
    geminiSettingsDialog.close();
  }
  pendingGeminiSummaryRevision = null;
  lastSelectionId = typeof selection.selectionId === "string" ? selection.selectionId : null;
  lastDuplicateSelectionLogId = null;
  selectedTextValue = selectedText;
  selectedSourceUrl = getSafeSourceUrl(selection.sourceUrl);
  selectedPageTitle = typeof selection.pageTitle === "string" ? selection.pageTitle : "";
  detectedLanguage = null;
  savedSummaryIdForCurrentSelection = null;
  savedSummaryTextForCurrentSelection = "";
  geminiConsentInput.checked = false;
  geminiSubmitStatusElement.textContent = "";
  summaryOutputElement.value = "";
  clearTranslation();
  translationControlsElement.hidden = true;
  summarySectionElement.hidden = true;
  saveSummaryButton.hidden = true;
  saveSummaryButton.disabled = false;
  saveStatusElement.textContent = "";
  savedSummaryForCurrentSelection = false;
  modelProgressElement.hidden = true;
  summarizeButton.textContent = "다시 요약하기";
  summarizeButton.hidden = true;
  summarizeButton.disabled = true;
  setAiStatus("");
  newSummaryButton.disabled = false;
  selectionCountElement.hidden = false;
  selectionCountElement.textContent = `${characterCount.toLocaleString("ko-KR")}자 선택됨`;
  newSummaryToolbarElement.hidden = false;
  if (characterCount < 100) {
    statusElement.textContent = "너무 짧아요. 100자 이상 선택해 주세요.";
    console.debug("[ClipMind:summary]", {
      event: "selection-rejected",
      reason: "too-short",
      characterCount
    });
  } else if (characterCount > 10000) {
    statusElement.textContent = "너무 길어요. 10,000자 이하로 선택해 주세요.";
    console.debug("[ClipMind:summary]", {
      event: "selection-rejected",
      reason: "too-long",
      characterCount
    });
  } else {
    statusElement.textContent = "요약을 시작합니다.";
    console.debug("[ClipMind:summary]", {
      event: "selection-validated",
      characterCount
    });
    void summarizeSelection();
  }
}

function startNewSummary() {
  const hadSelection = Boolean(selectedTextValue);
  const hadSummary = Boolean(summaryOutputElement.value.trim());
  selectionRevision += 1;
  pendingGeminiSummaryRevision = null;
  if (geminiSettingsDialog.open) {
    geminiSettingsDialog.close();
  }
  selectedTextValue = "";
  selectedSourceUrl = "";
  selectedPageTitle = "";
  detectedLanguage = null;
  savedSummaryIdForCurrentSelection = null;
  savedSummaryTextForCurrentSelection = "";
  savedSummaryForCurrentSelection = false;
  geminiConsentInput.checked = false;
  geminiSubmitStatusElement.textContent = "";
  summaryOutputElement.value = "";
  clearTranslation();
  translationControlsElement.hidden = true;
  summarySectionElement.hidden = true;
  saveSummaryButton.hidden = true;
  saveSummaryButton.disabled = false;
  newSummaryButton.disabled = false;
  saveStatusElement.textContent = "";
  modelProgressElement.hidden = true;
  modelProgressElement.value = 0;
  summarizeButton.textContent = "다시 요약하기";
  summarizeButton.hidden = true;
  summarizeButton.disabled = true;
  selectionCountElement.hidden = true;
  selectionCountElement.textContent = "";
  newSummaryToolbarElement.hidden = true;
  statusElement.textContent = "웹페이지에서 다른 텍스트를 선택하고 ClipMind 버튼을 눌러 새 요약을 시작하세요.";
  setAiStatus("");
  console.debug("[ClipMind:summary]", {
    event: "new-summary-started",
    status: "ready-for-selection",
    hadSelection,
    hadSummary
  });
}

async function prepareGeminiSummary(requestRevision) {
  if (geminiSettingsPromise) {
    await geminiSettingsPromise;
  }
  if (requestRevision !== selectionRevision) {
    return;
  }

  pendingGeminiSummaryRevision = requestRevision;
  geminiConsentInput.checked = false;
  geminiSubmitButton.disabled = !geminiStorageReady;
  geminiSubmitStatusElement.textContent = !geminiStorageReady
    ? "Gemini 설정을 불러오지 못했습니다. 다시 시도해 주세요."
    : !geminiApiKey
      ? "API 키를 입력하면 자동 저장됩니다. 이번 요약 전송에 동의한 뒤 진행해 주세요."
      : !geminiPermissionGranted
        ? "Google API 접근 권한을 허용한 뒤 이번 요약 전송에 동의해 주세요."
        : "이번 요약을 위해 선택한 텍스트를 Gemini API로 보내는 데 동의해 주세요.";
  geminiSubmitButton.textContent = geminiApiKey ? "동의하고 요약하기" : "저장 후 동의하고 요약하기";
  console.debug("[ClipMind:summary]", {
    event: "provider-selected",
    provider: "gemini",
    language: "ko"
  });
  openGeminiSettings();
}

async function submitGeminiSummary() {
  const requestRevision = pendingGeminiSummaryRevision;
  if (requestRevision === null || requestRevision !== selectionRevision) {
    geminiSubmitStatusElement.textContent = "요약할 선택 내용이 없습니다. 웹페이지에서 다시 선택해 주세요.";
    return;
  }
  if (!geminiStorageReady) {
    geminiSubmitStatusElement.textContent = "Gemini 설정을 준비하지 못했습니다. 확장프로그램을 새로고침해 주세요.";
    return;
  }

  const enteredKey = geminiApiKeyInput.value.trim();
  if (enteredKey && enteredKey !== geminiApiKey) {
    const saved = await saveGeminiApiKey();
    if (!saved) {
      return;
    }
  } else if (geminiKeySavePromise) {
    const saved = await geminiKeySavePromise;
    if (!saved) {
      return;
    }
  }

  const apiKey = geminiApiKeyInput.value.trim() || geminiApiKey;
  if (!apiKey) {
    geminiSubmitStatusElement.textContent = "Gemini API 키를 입력한 뒤 저장해 주세요.";
    geminiApiKeyInput.focus();
    return;
  }
  if (!geminiPermissionGranted) {
    geminiSubmitStatusElement.textContent = "Google API 접근 권한을 허용해 주세요. 허용되면 동의한 요약을 자동으로 이어갑니다.";
    return;
  }
  if (!geminiConsentInput.checked) {
    geminiSubmitStatusElement.textContent = "선택한 원문을 Google Gemini API로 보내는 데 동의해 주세요.";
    return;
  }

  const consentGiven = geminiConsentInput.checked;
  const characterCount = Array.from(selectedTextValue).length;
  geminiConsentInput.checked = false;
  geminiSubmitButton.disabled = true;
  geminiSubmitStatusElement.textContent = "요약을 시작합니다.";
  statusElement.textContent = "요약을 시작합니다.";
  setAiStatus("");
  console.debug("[ClipMind:gemini]", {
    event: "user-consented-request",
    characterCount
  });

  try {
    const summary = await ClipMindGemini.summarizeKorean({
      text: selectedTextValue,
      apiKey,
      consentGiven
    });
    if (requestRevision !== selectionRevision) {
      return;
    }

    displaySummary(summary);
    statusElement.textContent = "";
    setAiStatus("");
    pendingGeminiSummaryRevision = null;
    geminiSettingsDialog.close();
    console.debug("[ClipMind:gemini]", {
      event: "summary-completed",
      summaryCharacterCount: Array.from(summary).length
    });
  } catch (error) {
    if (requestRevision !== selectionRevision) {
      return;
    }
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.debug("[ClipMind:gemini]", {
      event: "summary-failed",
      errorName
    });
    geminiSubmitStatusElement.textContent = error instanceof Error && error.name.startsWith("Gemini")
      ? error.message
      : "Gemini 요약 요청에 실패했습니다. 네트워크와 API 설정을 확인해 주세요.";
    setAiStatus("한국어 요약을 완료하지 못했습니다. 설정 창에서 다시 시도해 주세요.");
  } finally {
    if (requestRevision === selectionRevision && geminiSettingsDialog.open) {
      geminiSubmitButton.disabled = false;
      geminiConsentInput.checked = false;
      geminiSubmitButton.textContent = "동의하고 다시 요약하기";
    }
  }
}

async function summarizeSelection() {
  if (!selectedTextValue) {
    setAiStatus("요약할 텍스트가 없습니다. 웹페이지에서 다시 선택해 주세요.");
    return;
  }

  const requestRevision = selectionRevision;
  let retryNeeded = true;
  clearTranslation();
  translationControlsElement.hidden = detectedLanguage !== "en";
  summarizeButton.hidden = true;
  summarizeButton.disabled = true;
  modelProgressElement.hidden = true;
  statusElement.textContent = "요약을 시작합니다.";
  setAiStatus("");

  try {
    if (!detectedLanguage) {
      detectedLanguage = await ClipMindSummarizer.detectLanguage(
        selectedTextValue,
        (progress) => {
          if (requestRevision !== selectionRevision) {
            return;
          }
          modelProgressElement.hidden = false;
          modelProgressElement.value = Math.max(0, Math.min(1, progress));
        }
      );
      if (requestRevision !== selectionRevision) {
        return;
      }
      modelProgressElement.hidden = true;
    }

    if (detectedLanguage === "ko") {
      await prepareGeminiSummary(requestRevision);
      retryNeeded = false;
      return;
    }

    console.debug("[ClipMind:summary]", {
      event: "provider-selected",
      provider: "built-in",
      language: detectedLanguage
    });
    const availability = await ClipMindSummarizer.checkAvailability(detectedLanguage);
    if (requestRevision !== selectionRevision) {
      return;
    }
    if (availability === "unavailable" || availability === null) {
      throw new Error("현재 브라우저나 기기에서 해당 언어의 요약 기능을 사용할 수 없습니다.");
    }

    const modelNeedsDownload = availability === "downloadable";
    if (availability === "downloading") {
      return;
    }

    if (availability !== "available" && availability !== "downloadable") {
      throw new Error("요약 모델의 사용 가능 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }

    modelProgressElement.value = 0;
    modelProgressElement.hidden = !modelNeedsDownload;

    const summary = await ClipMindSummarizer.summarize(
      selectedTextValue,
      detectedLanguage,
      (progress) => {
        if (requestRevision !== selectionRevision) {
          return;
        }
        modelProgressElement.value = Math.max(0, Math.min(1, progress));
      }
    );
    if (requestRevision !== selectionRevision) {
      return;
    }

    if (typeof summary !== "string" || !summary.trim()) {
      throw new Error("요약 결과가 비어 있습니다. 다시 시도해 주세요.");
    }

    displaySummary(summary);
    modelProgressElement.hidden = true;
    statusElement.textContent = "";
    setAiStatus("");
    retryNeeded = false;
    console.debug("[ClipMind:summary]", {
      event: "summary-completed",
      language: detectedLanguage,
      summaryCharacterCount: Array.from(summary.trim()).length
    });
  } catch (error) {
    if (requestRevision !== selectionRevision) {
      return;
    }
    modelProgressElement.hidden = true;
    showSummaryError(error);
  } finally {
    if (requestRevision === selectionRevision) {
      summarizeButton.hidden = !retryNeeded;
      summarizeButton.disabled = false;
    }
  }
}

summarizeButton.addEventListener("click", summarizeSelection);
newSummaryButton.addEventListener("click", startNewSummary);
summaryViewButton.addEventListener("click", () => updateActiveView("summary"));
savedViewButton.addEventListener("click", () => updateActiveView("saved"));

async function translateCurrentSummary() {
  const summary = summaryOutputElement.value.trim();
  if (detectedLanguage !== "en" || !summary) {
    translationStatusElement.textContent = "번역할 영어 요약문이 없습니다.";
    return;
  }

  const requestRevision = selectionRevision;
  translateSummaryButton.disabled = true;
  translationStatusElement.textContent = "번역 모델을 확인하고 있습니다. 처음에는 모델 다운로드가 필요할 수 있습니다.";
  translationProgressElement.hidden = true;
  translationProgressElement.value = 0;
  console.debug("[ClipMind:translation]", {
    event: "summary-translation-started",
    status: "processing",
    characterCount: Array.from(summary).length
  });
  try {
    const translation = await ClipMindTranslator.translate(summary, (progress) => {
      if (requestRevision !== selectionRevision || summary !== summaryOutputElement.value.trim()) {
        return;
      }
      const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100);
      translationProgressElement.hidden = false;
      translationProgressElement.value = Math.max(0, Math.min(1, progress));
      translationStatusElement.textContent = `번역 모델을 다운로드하는 중입니다 (${percent}%).`;
    });
    if (requestRevision !== selectionRevision || summary !== summaryOutputElement.value.trim()) {
      return;
    }

    translationSourceSummary = summary;
    translationOutputElement.value = translation;
    translationResultElement.hidden = false;
    translationProgressElement.hidden = true;
    translationStatusElement.textContent = "한국어 번역을 만들었습니다. 필요하면 수정한 뒤 요약과 함께 저장할 수 있습니다.";
    translateSummaryButton.textContent = "번역 다시 하기";
    if (
      savedSummaryIdForCurrentSelection &&
      savedSummaryTextForCurrentSelection === summary
    ) {
      try {
        await ClipMindStorage.updateSummary(savedSummaryIdForCurrentSelection, {
          translation: translationOutputElement.value.trim()
        });
        saveStatusElement.textContent = "한국어 번역을 저장한 요약에도 반영했습니다.";
        void refreshSavedSummaryCount();
      } catch (error) {
        console.debug("[ClipMind:translation]", {
          event: "saved-translation-update-failed",
          status: "failure",
          errorName: error instanceof Error ? error.name : "UnknownError"
        });
        saveStatusElement.textContent = "번역은 만들었지만 저장 항목에 반영하지 못했습니다. 저장 목록에서 다시 번역해 주세요.";
      }
    } else if (savedSummaryIdForCurrentSelection) {
      saveStatusElement.textContent = "번역은 만들었지만 요약문이 저장 당시와 달라 저장 항목에는 반영하지 않았습니다.";
    }
  } catch (error) {
    if (requestRevision !== selectionRevision) {
      return;
    }
    console.debug("[ClipMind:translation]", {
      event: "summary-translation-failed",
      status: "failure",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    translationProgressElement.hidden = true;
    translationStatusElement.textContent = error instanceof Error && error.name.startsWith("ClipMindTranslation")
      ? error.message
      : error && error.name === "NotAllowedError"
        ? "번역 모델을 시작하지 못했습니다. 번역 버튼을 다시 눌러 주세요."
        : error && error.name === "NetworkError"
          ? "번역 모델을 다운로드하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          : "번역에 실패했습니다. 잠시 후 다시 시도해 주세요. 번역 없이도 요약은 저장할 수 있습니다.";
  } finally {
    if (requestRevision === selectionRevision) {
      translateSummaryButton.disabled = false;
    }
  }
}

translateSummaryButton.addEventListener("click", translateCurrentSummary);

async function saveCurrentSummary() {
  const summary = summaryOutputElement.value.trim();
  if (!summary) {
    saveStatusElement.textContent = "저장할 요약문이 없습니다.";
    return;
  }
  if (savedSummaryForCurrentSelection) {
    return;
  }

  const requestRevision = selectionRevision;
  saveSummaryButton.disabled = true;
  newSummaryButton.disabled = true;
  saveStatusElement.textContent = "요약 결과를 이 기기에 저장하고 있습니다.";
  try {
    const translation = translationSourceSummary === summary && translationOutputElement.value.trim()
      ? translationOutputElement.value.trim()
      : undefined;
    const savedItem = await ClipMindStorage.saveSummary({
      summary,
      summaryLang: detectedLanguage,
      ...(translation ? { translation } : {}),
      sourceUrl: selectedSourceUrl,
      pageTitle: selectedPageTitle,
      folderId: summaryCategorySelect.value || null
    });
    if (requestRevision !== selectionRevision) {
      return;
    }

    savedSummaryIdForCurrentSelection = savedItem.id;
    savedSummaryTextForCurrentSelection = summary;
    savedSummaryForCurrentSelection = true;
    saveSummaryButton.hidden = true;
    let hasSavedTranslation = Boolean(translation);
    const latestTranslation = translationSourceSummary === summary
      ? translationOutputElement.value.trim()
      : "";
    if (latestTranslation && latestTranslation !== translation) {
      try {
        await ClipMindStorage.updateSummary(savedItem.id, { translation: latestTranslation });
        hasSavedTranslation = true;
      } catch (error) {
        console.debug("[ClipMind:translation]", {
          event: "saved-translation-update-failed",
          status: "failure",
          errorName: error instanceof Error ? error.name : "UnknownError"
        });
      }
    }
    if (hasSavedTranslation) {
      saveStatusElement.textContent = "요약 결과와 번역을 저장했습니다.";
    } else if (latestTranslation) {
      saveStatusElement.textContent = "요약 결과는 저장했지만 번역을 반영하지 못했습니다. 저장 목록에서 다시 번역해 주세요.";
    } else if (detectedLanguage === "en") {
      saveStatusElement.textContent = "요약 결과를 번역 없이 저장했습니다. 저장 목록에서 번역을 다시 시도할 수 있습니다.";
    } else {
      saveStatusElement.textContent = "요약 결과를 저장했습니다.";
    }
    void refreshSavedSummaryCount();
  } catch (error) {
    if (requestRevision !== selectionRevision) {
      return;
    }
    console.debug("[ClipMind:storage]", {
      event: "summary-save-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    saveStatusElement.textContent = error instanceof Error && error.name.startsWith("ClipMindStorage")
      ? error.message
      : "요약 결과를 저장하지 못했습니다. 저장소 상태를 확인한 뒤 다시 시도해 주세요.";
  } finally {
    if (requestRevision === selectionRevision) {
      newSummaryButton.disabled = false;
      if (!savedSummaryForCurrentSelection) {
        saveSummaryButton.disabled = false;
      }
    }
  }
}

saveSummaryButton.addEventListener("click", saveCurrentSummary);

function updateGeminiPermissionStatus(granted) {
  geminiPermissionGranted = granted;
  geminiPermissionButton.disabled = granted;
  geminiPermissionButton.textContent = granted
    ? "Google API 접근 권한 허용됨"
    : "Google API 접근 권한 허용";
  geminiPermissionStatusElement.textContent = granted
    ? "Gemini API 연결 권한이 허용되었습니다."
    : "요약을 보내기 전에 Google API 접근 권한을 허용해야 합니다.";
}

geminiSettingsCloseButton.addEventListener("click", () => geminiSettingsDialog.close());
geminiSettingsDialog.addEventListener("close", () => {
  const closedRevision = pendingGeminiSummaryRevision;
  pendingGeminiSummaryRevision = null;
  resetGeminiApiKeyVisibility();
  if (closedRevision === selectionRevision) {
    summarizeButton.textContent = "다시 요약하기";
    summarizeButton.hidden = false;
    summarizeButton.disabled = false;
    setAiStatus("요약 설정이 닫혔습니다. 계속하려면 다시 요약하기를 눌러 주세요.");
  }
});
geminiSettingsDialog.addEventListener("click", (event) => {
  if (event.target === geminiSettingsDialog) {
    geminiSettingsDialog.close();
  }
});

geminiApiKeyToggleButton.addEventListener("click", () => {
  const isVisible = geminiApiKeyInput.type === "text";
  geminiApiKeyInput.type = isVisible ? "password" : "text";
  geminiApiKeyToggleButton.textContent = isVisible ? "키 보기" : "키 숨기기";
  geminiApiKeyToggleButton.setAttribute("aria-pressed", String(!isVisible));
});

async function loadGeminiSettings() {
  try {
    await chrome.storage.local.setAccessLevel({
      accessLevel: "TRUSTED_CONTEXTS"
    });
    const stored = await chrome.storage.local.get(GEMINI_API_KEY_STORAGE_KEY);
    const storedKey = stored[GEMINI_API_KEY_STORAGE_KEY];
    geminiApiKey = typeof storedKey === "string" ? storedKey : "";
    geminiApiKeyInput.value = geminiApiKey;
    geminiStorageReady = true;
    geminiSaveKeyButton.disabled = false;
    geminiRemoveKeyButton.disabled = false;
    geminiSubmitButton.disabled = false;
    geminiKeyStatusElement.textContent = geminiApiKey
      ? "저장된 API 키를 계속 사용합니다. 새 키를 입력하면 자동으로 교체됩니다."
      : "키를 입력한 뒤 포커스를 옮기거나 Enter를 누르면 자동 저장됩니다.";
    const permissionGranted = await chrome.permissions.contains({
      origins: [GEMINI_API_ORIGIN]
    });
    updateGeminiPermissionStatus(permissionGranted);
  } catch (error) {
    console.debug("[ClipMind:gemini]", {
      event: "settings-load-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    geminiKeyStatusElement.textContent = "Gemini 설정을 불러오지 못했습니다. 확장프로그램을 새로고침해 주세요.";
    geminiPermissionStatusElement.textContent = "Google API 접근 권한 상태를 확인하지 못했습니다.";
    geminiSubmitButton.disabled = true;
  }
}

async function verifyGeminiApiKey() {
  if (!geminiStorageReady) {
    geminiVerifyStatusElement.textContent = "Gemini 설정을 준비하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return;
  }
  const apiKey = geminiApiKeyInput.value.trim() || geminiApiKey;
  if (!apiKey) {
    geminiVerifyStatusElement.textContent = "확인할 API 키를 입력해 주세요.";
    return;
  }
  if (!geminiPermissionGranted) {
    geminiVerifyStatusElement.textContent = "Google API 접근 권한을 허용한 뒤 키를 확인해 주세요.";
    return;
  }

  geminiVerifyKeyButton.disabled = true;
  geminiVerifyStatusElement.textContent = "선택 텍스트를 보내지 않고 API 키 연결을 확인하고 있습니다.";
  try {
    await ClipMindGemini.verifyApiKey(apiKey);
    geminiVerifyStatusElement.textContent = "Gemini API 키와 모델 연결이 확인되었습니다.";
  } catch (error) {
    console.debug("[ClipMind:gemini]", {
      event: "key-verification-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    geminiVerifyStatusElement.textContent = error instanceof Error && error.name.startsWith("Gemini")
      ? error.message
      : "API 키를 확인하지 못했습니다. 네트워크와 권한을 확인해 주세요.";
  } finally {
    geminiVerifyKeyButton.disabled = false;
  }
}

geminiVerifyKeyButton.addEventListener("click", verifyGeminiApiKey);

function saveGeminiApiKey() {
  if (geminiKeySavePromise) {
    return geminiKeySavePromise;
  }
  if (!geminiStorageReady) {
    geminiKeyStatusElement.textContent = "보호된 로컬 저장소를 준비하지 못했습니다. 키를 저장할 수 없습니다.";
    return Promise.resolve(false);
  }
  const apiKey = geminiApiKeyInput.value.trim();
  if (!apiKey) {
    geminiKeyStatusElement.textContent = "저장할 API 키를 입력해 주세요.";
    return Promise.resolve(false);
  }

  geminiApiKeyInput.disabled = true;
  geminiSaveKeyButton.disabled = true;
  geminiRemoveKeyButton.disabled = true;
  geminiKeySavePromise = (async () => {
    try {
      await chrome.storage.local.set({
        [GEMINI_API_KEY_STORAGE_KEY]: apiKey
      });
      geminiApiKey = apiKey;
      geminiKeyStatusElement.textContent = "API 키를 이 기기에 저장했습니다. 다음에도 자동으로 사용합니다.";
      console.debug("[ClipMind:gemini]", {
        event: "api-key-autosaved",
        storage: "chrome.storage.local"
      });
      return true;
    } catch (error) {
      console.debug("[ClipMind:gemini]", {
        event: "api-key-save-failed",
        errorName: error instanceof Error ? error.name : "UnknownError"
      });
      geminiKeyStatusElement.textContent = "API 키를 저장하지 못했습니다. 저장소 상태를 확인해 주세요.";
      return false;
    } finally {
      geminiApiKeyInput.disabled = false;
      geminiSaveKeyButton.disabled = false;
      geminiRemoveKeyButton.disabled = false;
      geminiKeySavePromise = null;
    }
  })();
  return geminiKeySavePromise;
}

geminiApiKeyInput.addEventListener("change", () => {
  void saveGeminiApiKey();
});
geminiApiKeyInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    void saveGeminiApiKey();
  }
});
geminiSaveKeyButton.addEventListener("click", () => {
  void saveGeminiApiKey();
});
geminiSubmitButton.addEventListener("click", submitGeminiSummary);

geminiRemoveKeyButton.addEventListener("click", async () => {
  if (!geminiStorageReady) {
    geminiKeyStatusElement.textContent = "보호된 로컬 저장소를 준비하지 못했습니다. 키를 삭제할 수 없습니다.";
    return;
  }
  if (!window.confirm("저장된 Gemini API 키를 삭제할까요?")) {
    return;
  }

  geminiRemoveKeyButton.disabled = true;
  try {
    await chrome.storage.local.remove(GEMINI_API_KEY_STORAGE_KEY);
    geminiApiKey = "";
    geminiApiKeyInput.value = "";
    resetGeminiApiKeyVisibility();
    geminiKeyStatusElement.textContent = "저장된 API 키를 삭제했습니다.";
    console.debug("[ClipMind:gemini]", {
      event: "api-key-removed"
    });
  } catch (error) {
    console.debug("[ClipMind:gemini]", {
      event: "api-key-remove-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    geminiKeyStatusElement.textContent = "API 키를 삭제하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    geminiRemoveKeyButton.disabled = false;
  }
});

geminiPermissionButton.addEventListener("click", () => {
  geminiPermissionButton.disabled = true;
  geminiPermissionStatusElement.textContent = "Google API 접근 권한을 요청하고 있습니다.";
  chrome.permissions.request({
    origins: [GEMINI_API_ORIGIN]
  }).then(async (granted) => {
    updateGeminiPermissionStatus(granted);
    if (!granted) {
      geminiPermissionStatusElement.textContent = "권한이 허용되지 않았습니다. 허용해야 Gemini API를 사용할 수 있습니다.";
    } else if (
      pendingGeminiSummaryRevision === selectionRevision &&
      geminiConsentInput.checked
    ) {
      await submitGeminiSummary();
    }
    console.debug("[ClipMind:gemini]", {
      event: "host-permission-requested",
      granted
    });
  }).catch((error) => {
    geminiPermissionButton.disabled = false;
    geminiPermissionStatusElement.textContent = "Google API 접근 권한을 요청하지 못했습니다. 다시 시도해 주세요.";
    console.debug("[ClipMind:gemini]", {
      event: "host-permission-request-failed",
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
  });
});

function loadPendingSelection() {
  chrome.runtime.sendMessage({
    type: ClipMindMessages.GET_PENDING_SELECTION
  }).then((response) => {
    if (!response || !response.ok) {
      if (!selectedTextValue) {
        statusElement.textContent = response && response.error
          ? response.error
          : "선택 내용을 불러오지 못했습니다. 웹페이지에서 다시 시도해 주세요.";
      }
      return;
    }

    if (response.selection || !selectedTextValue) {
      showSelection(response.selection);
    }
  }).catch((error) => {
    console.error("ClipMind 선택 내용을 요청하지 못했습니다.", error);
    if (!selectedTextValue) {
      statusElement.textContent = "선택 내용을 불러오지 못했습니다. 웹페이지에서 다시 시도해 주세요.";
    }
  });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  const pendingSelection = changes.pendingSelection;
  if (areaName === "session" && pendingSelection && pendingSelection.newValue) {
    showSelection(pendingSelection.newValue);
    loadPendingSelection();
  }
  if (
    areaName === "local" &&
    (changes.clipmindSavedSummaries || changes.clipmindSavedFolders)
  ) {
    void refreshSavedSummaryCount();
  }
});

loadPendingSelection();
geminiSettingsPromise = loadGeminiSettings();
void refreshSavedSummaryCount();
