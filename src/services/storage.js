globalThis.ClipMindStorage = (() => {
  const SAVED_SUMMARIES_KEY = "clipmindSavedSummaries";
  const SAVED_FOLDERS_KEY = "clipmindSavedFolders";
  const MAX_FOLDER_NAME_LENGTH = 50;

  function createError(name, message) {
    const error = new Error(message);
    error.name = name;
    return error;
  }

  function validateFileName(value) {
    if (typeof value !== "string" || !value.trim()) {
      throw createError("ClipMindStorageInvalidFileNameError", "파일 이름을 입력해 주세요.");
    }
    const fileName = value.trim();
    if (
      Array.from(fileName).length > 100 ||
      /[<>:"/\\|?*\u0000-\u001f]/.test(fileName) ||
      fileName === "." ||
      fileName === ".."
    ) {
      throw createError("ClipMindStorageInvalidFileNameError", "파일 이름은 100자 이내로 입력하고 특수 경로 문자는 사용할 수 없습니다.");
    }
    return fileName;
  }

  function makeDefaultFileName(pageTitle) {
    const safeTitle = pageTitle.trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .trim();
    const fileName = Array.from(safeTitle || "저장한 요약").slice(0, 100).join("");
    return validateFileName(fileName);
  }

  function validateFolderName(value) {
    if (typeof value !== "string" || !value.trim()) {
      throw createError("ClipMindStorageInvalidFolderNameError", "카테고리 이름을 입력해 주세요.");
    }
    const name = value.trim();
    if (Array.from(name).length > MAX_FOLDER_NAME_LENGTH || /[<>:"/\\|?*\u0000-\u001f]/.test(name)) {
      throw createError("ClipMindStorageInvalidFolderNameError", `카테고리 이름은 ${MAX_FOLDER_NAME_LENGTH}자 이내로 입력해 주세요.`);
    }
    return name;
  }

  async function readSummaryItems() {
    const stored = await chrome.storage.local.get(SAVED_SUMMARIES_KEY);
    const items = stored[SAVED_SUMMARIES_KEY];
    if (items === undefined) {
      return [];
    }
    if (!Array.isArray(items)) {
      throw createError("ClipMindStorageDataError", "저장된 요약 목록의 형식이 올바르지 않습니다.");
    }

    for (const item of items) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.id !== "string" ||
        typeof item.summary !== "string" ||
        (item.summaryLang !== "ko" && item.summaryLang !== "en") ||
        typeof item.sourceUrl !== "string" ||
        typeof item.pageTitle !== "string" ||
        typeof item.createdAt !== "string" ||
        (item.translation !== undefined &&
          (item.summaryLang !== "en" || typeof item.translation !== "string" || !item.translation.trim())) ||
        (item.fileName !== undefined && typeof item.fileName !== "string") ||
        (item.folderId !== undefined && item.folderId !== null && typeof item.folderId !== "string")
      ) {
        throw createError("ClipMindStorageDataError", "저장된 요약 항목의 형식이 올바르지 않습니다.");
      }
    }
    return items;
  }

  async function readFolders() {
    const stored = await chrome.storage.local.get(SAVED_FOLDERS_KEY);
    const folders = stored[SAVED_FOLDERS_KEY];
    if (folders === undefined) {
      return [];
    }
    if (!Array.isArray(folders)) {
      throw createError("ClipMindStorageDataError", "저장된 카테고리 목록의 형식이 올바르지 않습니다.");
    }

    const ids = new Set();
    for (const folder of folders) {
      if (
        !folder ||
        typeof folder !== "object" ||
        typeof folder.id !== "string" ||
        !folder.id ||
        typeof folder.name !== "string" ||
        !folder.name.trim() ||
        (folder.parentId !== null && typeof folder.parentId !== "string") ||
        typeof folder.createdAt !== "string" ||
        ids.has(folder.id)
      ) {
        throw createError("ClipMindStorageDataError", "저장된 카테고리 항목의 형식이 올바르지 않습니다.");
      }
      ids.add(folder.id);
    }

    for (const folder of folders) {
      if (folder.parentId === null) {
        continue;
      }
      const parent = folders.find((candidate) => candidate.id === folder.parentId);
      if (!parent || parent.parentId !== null) {
        throw createError("ClipMindStorageDataError", "카테고리 계층이 올바르지 않습니다.");
      }
    }

    const flattenedFolders = folders.map((folder) => ({
      ...folder,
      parentId: null
    }));
    if (folders.some((folder) => folder.parentId !== null)) {
      await chrome.storage.local.set({
        [SAVED_FOLDERS_KEY]: flattenedFolders
      });
      console.debug("[ClipMind:storage]", {
        event: "nested-categories-flattened",
        categoryCount: flattenedFolders.length
      });
    }
    return flattenedFolders;
  }

  function assertUniqueSiblingName(folders, name, parentId, excludeId) {
    const normalizedName = name.toLocaleLowerCase();
    if (folders.some((folder) =>
      folder.id !== excludeId &&
      folder.parentId === parentId &&
      folder.name.toLocaleLowerCase() === normalizedName
    )) {
      throw createError("ClipMindStorageDuplicateFolderError", "같은 위치에 같은 이름의 카테고리가 이미 있습니다.");
    }
  }

  function validateSummaryInput(input) {
    if (!input || typeof input !== "object") {
      throw createError("ClipMindStorageInvalidInputError", "저장할 요약 정보를 확인할 수 없습니다.");
    }

    if (typeof input.summary !== "string" || !input.summary.trim()) {
      throw createError("ClipMindStorageInvalidSummaryError", "저장할 요약문을 입력해 주세요.");
    }
    if (input.summaryLang !== "ko" && input.summaryLang !== "en") {
      throw createError("ClipMindStorageInvalidLanguageError", "요약 언어를 확인할 수 없습니다.");
    }
    if (
      input.translation !== undefined &&
      (input.summaryLang !== "en" || typeof input.translation !== "string" || !input.translation.trim())
    ) {
      throw createError("ClipMindStorageInvalidTranslationError", "영어 요약에 사용할 한국어 번역을 확인할 수 없습니다.");
    }
    if (typeof input.pageTitle !== "string") {
      throw createError("ClipMindStorageInvalidPageTitleError", "원문 페이지 제목을 확인할 수 없습니다.");
    }
    if (input.folderId !== undefined && input.folderId !== null && typeof input.folderId !== "string") {
      throw createError("ClipMindStorageInvalidFolderError", "카테고리를 확인할 수 없습니다.");
    }

    let sourceUrl = "";
    if (input.sourceUrl !== "") {
      if (typeof input.sourceUrl !== "string") {
        throw createError("ClipMindStorageInvalidSourceUrlError", "원문 주소를 확인할 수 없습니다.");
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(input.sourceUrl);
      } catch (error) {
        throw createError("ClipMindStorageInvalidSourceUrlError", "원문 주소 형식이 올바르지 않습니다.");
      }
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw createError("ClipMindStorageInvalidSourceUrlError", "HTTP 또는 HTTPS 원문 주소만 저장할 수 있습니다.");
      }
      sourceUrl = parsedUrl.href;
    }

    return {
      summary: input.summary.trim(),
      summaryLang: input.summaryLang,
      translation: input.translation === undefined ? undefined : input.translation.trim(),
      sourceUrl,
      pageTitle: input.pageTitle,
      fileName: validateFileName(
        typeof input.fileName === "string" && input.fileName.trim()
          ? input.fileName
          : makeDefaultFileName(input.pageTitle)
      ),
      folderId: input.folderId === undefined ? null : input.folderId
    };
  }

  async function saveSummary(input) {
    const validatedInput = validateSummaryInput(input);
    const existingItems = await readSummaryItems();
    const folders = await readFolders();
    if (
      validatedInput.folderId !== null &&
      !folders.some((folder) => folder.id === validatedInput.folderId)
    ) {
      throw createError("ClipMindStorageMissingFolderError", "선택한 카테고리를 찾을 수 없습니다.");
    }

    const item = {
      id: crypto.randomUUID(),
      fileName: validatedInput.fileName,
      summary: validatedInput.summary,
      summaryLang: validatedInput.summaryLang,
      ...(validatedInput.translation ? { translation: validatedInput.translation } : {}),
      sourceUrl: validatedInput.sourceUrl,
      pageTitle: validatedInput.pageTitle,
      folderId: validatedInput.folderId,
      createdAt: new Date().toISOString()
    };

    await chrome.storage.local.set({
      [SAVED_SUMMARIES_KEY]: [...(existingItems || []), item]
    });

    console.debug("[ClipMind:storage]", {
      event: "summary-saved",
      folderAssigned: Boolean(item.folderId),
      summaryCharacterCount: Array.from(item.summary).length,
      hasSourceUrl: Boolean(item.sourceUrl),
      hasTranslation: Boolean(item.translation)
    });
    return item;
  }

  async function getSummaries() {
    const items = await readSummaryItems();
    const folders = await readFolders();
    for (const item of items) {
      if (
        item.folderId !== undefined &&
        item.folderId !== null &&
        !folders.some((folder) => folder.id === item.folderId)
      ) {
        throw createError("ClipMindStorageDataError", "요약 항목이 존재하지 않는 카테고리를 참조합니다.");
      }
    }

    const summaries = items.map((item) => ({
      ...item,
      fileName: item.fileName || item.pageTitle || "저장한 요약",
      folderId: item.folderId || null
    })).sort((first, second) => {
      const firstDate = Date.parse(first.createdAt) || 0;
      const secondDate = Date.parse(second.createdAt) || 0;
      return secondDate - firstDate;
    });
    console.debug("[ClipMind:storage]", {
      event: "summaries-loaded",
      itemCount: summaries.length
    });
    return summaries;
  }

  async function getFolders() {
    return readFolders();
  }

  async function createFolder(input) {
    if (!input || typeof input !== "object") {
      throw createError("ClipMindStorageInvalidFolderError", "카테고리 정보를 확인할 수 없습니다.");
    }
    const name = validateFolderName(input.name);
    const parentId = input.parentId === undefined ? null : input.parentId;
    if (parentId !== null && typeof parentId !== "string") {
      throw createError("ClipMindStorageInvalidFolderError", "상위 카테고리를 확인할 수 없습니다.");
    }

    const folders = await readFolders();
    if (parentId !== null) {
      throw createError("ClipMindStorageFolderDepthError", "카테고리는 1단계만 만들 수 있습니다.");
    }
    assertUniqueSiblingName(folders, name, parentId, null);

    const folder = {
      id: crypto.randomUUID(),
      name,
      parentId,
      createdAt: new Date().toISOString()
    };
    await chrome.storage.local.set({
      [SAVED_FOLDERS_KEY]: [...folders, folder]
    });
    console.debug("[ClipMind:storage]", {
      event: "category-created",
      depth: 1
    });
    return folder;
  }

  async function renameFolder(id, value) {
    if (typeof id !== "string" || !id) {
      throw createError("ClipMindStorageInvalidIdError", "이름을 바꿀 카테고리를 확인할 수 없습니다.");
    }
    const name = validateFolderName(value);
    const folders = await readFolders();
    const folder = folders.find((item) => item.id === id);
    if (!folder) {
      throw createError("ClipMindStorageMissingFolderError", "카테고리를 찾을 수 없습니다.");
    }
    assertUniqueSiblingName(folders, name, folder.parentId, folder.id);

    const updatedFolders = folders.map((item) =>
      item.id === id ? { ...item, name } : item
    );
    await chrome.storage.local.set({
      [SAVED_FOLDERS_KEY]: updatedFolders
    });
    console.debug("[ClipMind:storage]", {
      event: "category-renamed"
    });
  }

  async function deleteFolder(id) {
    if (typeof id !== "string" || !id) {
      throw createError("ClipMindStorageInvalidIdError", "삭제할 카테고리를 확인할 수 없습니다.");
    }
    const folders = await readFolders();
    if (!folders.some((folder) => folder.id === id)) {
      throw createError("ClipMindStorageMissingFolderError", "카테고리를 찾을 수 없습니다.");
    }
    if (folders.some((folder) => folder.parentId === id)) {
      throw createError("ClipMindStorageFolderNotEmptyError", "하위 카테고리를 먼저 이동하거나 삭제해 주세요.");
    }
    const items = await readSummaryItems();
    if (items.some((item) => item.folderId === id)) {
      throw createError("ClipMindStorageFolderNotEmptyError", "카테고리의 저장 요약을 먼저 다른 카테고리로 이동해 주세요.");
    }
    await chrome.storage.local.set({
      [SAVED_FOLDERS_KEY]: folders.filter((folder) => folder.id !== id)
    });
    console.debug("[ClipMind:storage]", {
      event: "category-deleted",
      remainingFolderCount: folders.length - 1
    });
  }

  async function updateSummary(id, updates) {
    if (typeof id !== "string" || !id || !updates || typeof updates !== "object") {
      throw createError("ClipMindStorageInvalidInputError", "요약 항목 변경 정보를 확인할 수 없습니다.");
    }
    const items = await readSummaryItems();
    const item = items.find((entry) => entry.id === id);
    if (!item) {
      throw createError("ClipMindStorageMissingItemError", "저장한 요약을 찾을 수 없습니다.");
    }

    const updatedFields = {};
    if (Object.prototype.hasOwnProperty.call(updates, "fileName")) {
      updatedFields.fileName = validateFileName(updates.fileName);
    }
    if (Object.prototype.hasOwnProperty.call(updates, "folderId")) {
      if (updates.folderId !== null && typeof updates.folderId !== "string") {
        throw createError("ClipMindStorageInvalidFolderError", "카테고리를 확인할 수 없습니다.");
      }
      if (updates.folderId !== null) {
        const folders = await readFolders();
        if (!folders.some((folder) => folder.id === updates.folderId)) {
          throw createError("ClipMindStorageMissingFolderError", "선택한 카테고리를 찾을 수 없습니다.");
        }
      }
      updatedFields.folderId = updates.folderId;
    }
    if (Object.prototype.hasOwnProperty.call(updates, "translation")) {
      if (item.summaryLang !== "en" || typeof updates.translation !== "string" || !updates.translation.trim()) {
        throw createError("ClipMindStorageInvalidTranslationError", "영어 요약에 사용할 한국어 번역을 확인할 수 없습니다.");
      }
      updatedFields.translation = updates.translation.trim();
    }
    if (Object.keys(updatedFields).length === 0) {
      throw createError("ClipMindStorageInvalidInputError", "변경할 파일 이름, 카테고리 또는 번역을 지정해 주세요.");
    }

    await chrome.storage.local.set({
      [SAVED_SUMMARIES_KEY]: items.map((entry) =>
        entry.id === id ? { ...entry, ...updatedFields } : entry
      )
    });
    console.debug("[ClipMind:storage]", {
      event: Object.prototype.hasOwnProperty.call(updatedFields, "fileName")
        ? "summary-renamed"
        : Object.prototype.hasOwnProperty.call(updatedFields, "translation")
          ? "summary-translation-updated"
          : "summary-category-updated",
      categoryAssigned: Object.prototype.hasOwnProperty.call(updatedFields, "folderId")
        ? Boolean(updatedFields.folderId)
        : undefined
    });
  }

  async function deleteSummary(id) {
    if (typeof id !== "string" || !id) {
      throw createError("ClipMindStorageInvalidIdError", "삭제할 요약 항목을 확인할 수 없습니다.");
    }

    const stored = await chrome.storage.local.get(SAVED_SUMMARIES_KEY);
    const items = stored[SAVED_SUMMARIES_KEY];
    if (items === undefined || !Array.isArray(items)) {
      throw createError("ClipMindStorageDataError", "저장된 요약 목록의 형식이 올바르지 않습니다.");
    }

    const itemIndex = items.findIndex((item) => item && item.id === id);
    if (itemIndex === -1) {
      throw createError("ClipMindStorageMissingItemError", "해당 요약은 이미 삭제되었거나 존재하지 않습니다.");
    }

    const updatedItems = items.filter((item) => item.id !== id);
    await chrome.storage.local.set({
      [SAVED_SUMMARIES_KEY]: updatedItems
    });

    console.debug("[ClipMind:storage]", {
      event: "summary-deleted",
      remainingItemCount: updatedItems.length
    });
  }

  return Object.freeze({
    createFolder,
    deleteFolder,
    deleteSummary,
    getFolders,
    getSummaries,
    renameFolder,
    saveSummary,
    updateSummary
  });
})();
