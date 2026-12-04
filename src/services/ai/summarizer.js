globalThis.ClipMindSummarizer = (() => {
  const DETECTABLE_LANGUAGES = new Set(["en", "ko"]);
  const SUMMARIZER_LANGUAGES = ["de", "en", "es", "fr", "ja"];
  const SUPPORTED_SUMMARIZER_LANGUAGES = new Set(SUMMARIZER_LANGUAGES);

  function getLanguageDetector() {
    if (typeof globalThis.LanguageDetector === "undefined") {
      throw new Error("이 Chrome에서는 내장 언어 감지 기능을 사용할 수 없습니다.");
    }
    return globalThis.LanguageDetector;
  }

  function getSummarizer() {
    if (typeof globalThis.Summarizer === "undefined") {
      throw new Error("이 Chrome에서는 내장 요약 기능을 사용할 수 없습니다. 최신 데스크톱 Chrome을 사용해 주세요.");
    }
    return globalThis.Summarizer;
  }

  async function detectLanguage(text, onDownloadProgress) {
    const detectorApi = getLanguageDetector();
    const availability = await detectorApi.availability();
    if (availability === "unavailable" || availability === null) {
      throw new Error("현재 브라우저나 기기에서 언어 감지 기능을 사용할 수 없습니다.");
    }

    const detector = await detectorApi.create({
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) => {
          if (typeof onDownloadProgress === "function") {
            onDownloadProgress(event.loaded);
          }
        });
      }
    });
    try {
      const results = await detector.detect(text);
      const bestMatch = results[0];
      if (
        !bestMatch ||
        typeof bestMatch.detectedLanguage !== "string" ||
        typeof bestMatch.confidence !== "number"
      ) {
        throw new Error("선택한 글의 언어를 감지하지 못했습니다. 더 긴 텍스트를 선택해 주세요.");
      }

      const language = bestMatch.detectedLanguage.toLowerCase().split("-")[0];
      if (bestMatch.confidence < 0.5) {
        throw new Error("선택한 글의 언어를 확실히 감지하지 못했습니다. 더 긴 텍스트를 선택해 주세요.");
      }
      if (!DETECTABLE_LANGUAGES.has(language)) {
        throw new Error("ClipMind는 현재 한국어와 영어 요약만 지원합니다.");
      }

      return language;
    } finally {
      detector.destroy();
    }
  }

  function assertSummarizerLanguage(language) {
    if (SUPPORTED_SUMMARIZER_LANGUAGES.has(language)) {
      return;
    }

    const error = new Error(
      `Chrome 내장 요약 기능은 현재 ${SUMMARIZER_LANGUAGES.join(", ")} 언어만 지원합니다. ` +
      "한국어 요약은 사용할 수 없으니 지원되는 언어의 텍스트를 선택해 주세요."
    );
    error.name = "UnsupportedSummarizerLanguageError";
    throw error;
  }

  function getOptions(language) {
    return {
      type: "tldr",
      format: "plain-text",
      length: "medium",
      expectedInputLanguages: [language],
      outputLanguage: language
    };
  }

  function checkAvailability(language) {
    assertSummarizerLanguage(language);
    return getSummarizer().availability(getOptions(language));
  }

  async function summarize(text, language, onDownloadProgress) {
    assertSummarizerLanguage(language);
    const summarizerApi = getSummarizer();
    const summarizer = await summarizerApi.create({
      ...getOptions(language),
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) => {
          if (typeof onDownloadProgress === "function") {
            onDownloadProgress(event.loaded);
          }
        });
      }
    });

    try {
      return await summarizer.summarize(text);
    } finally {
      summarizer.destroy();
    }
  }

  return Object.freeze({
    checkAvailability,
    detectLanguage,
    summarize
  });
})();
