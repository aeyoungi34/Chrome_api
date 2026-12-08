globalThis.ClipMindTranslator = (() => {
  const TRANSLATION_OPTIONS = {
    sourceLanguage: "en",
    targetLanguage: "ko"
  };

  function createError(name, message) {
    const error = new Error(message);
    error.name = name;
    return error;
  }

  function getTranslator() {
    if (typeof globalThis.Translator === "undefined") {
      throw createError(
        "ClipMindTranslationUnavailableError",
        "이 Chrome에서는 내장 번역 기능을 사용할 수 없습니다. 최신 데스크톱 Chrome에서 다시 시도해 주세요."
      );
    }
    return globalThis.Translator;
  }

  async function translate(text, onDownloadProgress) {
    if (typeof text !== "string" || !text.trim()) {
      throw createError("ClipMindTranslationInvalidInputError", "번역할 영어 요약문이 없습니다.");
    }

    const characterCount = Array.from(text).length;
    console.debug("[ClipMind:translation]", {
      event: "input-validated",
      status: "success",
      characterCount,
      sourceLanguage: TRANSLATION_OPTIONS.sourceLanguage,
      targetLanguage: TRANSLATION_OPTIONS.targetLanguage
    });

    let translator;
    try {
      const translatorApi = getTranslator();
      const availability = await translatorApi.availability(TRANSLATION_OPTIONS);
      console.debug("[ClipMind:translation]", {
        event: "availability-checked",
        status: availability,
        sourceLanguage: TRANSLATION_OPTIONS.sourceLanguage,
        targetLanguage: TRANSLATION_OPTIONS.targetLanguage
      });
      if (availability === "unavailable" || availability === null) {
        throw createError(
          "ClipMindTranslationUnsupportedError",
          "현재 브라우저나 기기에서 영어→한국어 번역을 지원하지 않습니다."
        );
      }
      if (availability !== "available" && availability !== "downloadable" && availability !== "downloading") {
        throw createError(
          "ClipMindTranslationAvailabilityError",
          "번역 모델의 사용 가능 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
      }

      translator = await translatorApi.create({
        ...TRANSLATION_OPTIONS,
        monitor(monitor) {
          monitor.addEventListener("downloadprogress", (event) => {
            if (typeof onDownloadProgress === "function") {
              onDownloadProgress(event.loaded);
            }
          });
        }
      });
      const translation = await translator.translate(text);
      if (typeof translation !== "string" || !translation.trim()) {
        throw createError("ClipMindTranslationEmptyResultError", "번역 결과가 비어 있습니다.");
      }
      console.debug("[ClipMind:translation]", {
        event: "translation-completed",
        status: "success",
        translationCharacterCount: Array.from(translation.trim()).length
      });
      return translation.trim();
    } catch (error) {
      console.debug("[ClipMind:translation]", {
        event: "translation-failed",
        status: "failure",
        errorName: error instanceof Error ? error.name : "UnknownError"
      });
      throw error;
    } finally {
      if (translator) {
        translator.destroy();
      }
    }
  }

  return Object.freeze({
    translate
  });
})();
