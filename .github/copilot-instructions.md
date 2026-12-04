# Copilot instructions

## Project and commands

- ClipMind is a Chrome desktop extension using Manifest V3 and plain JavaScript, HTML, and CSS. Treat `AGENTS.md` as the implementation guidance and `prd (2).md` as the product requirements source.
- There is no `package.json`, build script, test runner, or lint configuration in this repository. No project-defined full-suite or single-test command exists.
- For a focused JavaScript syntax check, run `node --check <path-to-file>` on each changed script. To validate the manifest JSON, run `node -e "JSON.parse(require('node:fs').readFileSync('manifest.json', 'utf8'))"`.

## Architecture

- `manifest.json` declares the MV3 service worker, the side panel, and content scripts on HTTP/HTTPS pages. The content script watches page selections and draws the ClipMind action inside a shadow root so page styles do not leak into it.
- Clicking that action sends `ClipMindMessages.OPEN_SIDE_PANEL` from `src/content/content-script.js`. `src/background/service-worker.js` calls `chrome.sidePanel.open()` in response to the user gesture and temporarily stores the selected text and page metadata in `chrome.storage.session`.
- The side panel retrieves the pending selection through `ClipMindMessages.GET_PENDING_SELECTION`. It also listens for session storage changes so a new selection can replace the displayed one while the panel is already open.
- `src/sidepanel/index.html` loads shared message constants, the AI service, and then the side-panel controller. Preserve this script order: these are classic scripts that expose APIs through `globalThis`, not ES modules.
- `src/sidepanel/sidepanel.js` owns panel state and UI updates. AI work is delegated to `src/services/ai/summarizer.js` and must remain in the side-panel page, not the service worker or a Web Worker.
- The AI service detects the selected text language, checks runtime availability for the browser's built-in `Summarizer`, and requests a `tldr` / `medium` / `plain-text` summary. Model creation and any required download are initiated from the user's button click. Language and model support must be determined at runtime; do not assume Korean is available.
- The current implementation covers selection transfer, built-in summarization, an opt-in Gemini API fallback for Korean summaries, saving/viewing summaries, editable item names, and one-level categories in `chrome.storage.local` through `src/services/storage.js`. The saved view shows category names first, then summary titles, and reveals each summary when its title is opened. Gemini uses the `gemini-3.5-flash-lite` REST endpoint from the side panel, stores the key in local storage restricted to trusted extension contexts, and requests optional host access only after a user click. Search and translation are not implemented yet.

## Repository-specific conventions

- Cross-context message names live in `src/shared/messages.js` as the `ClipMindMessages` global. Add new message types there rather than duplicating string literals; keep request/response payloads explicit.
- Selection handoff is ephemeral: use the existing `chrome.storage.session` message flow, and consume pending selection data after the panel reads it. Do not put selected text in persistent storage as part of this flow.
- Selection length is counted with `Array.from(text).length` and accepted only from 100 through 10,000 characters. Keep the same boundaries when adding downstream processing.
- User-facing copy and progress/error status are Korean and use live regions in the panel. Keep API availability, model download, and failure states visible; do not silently substitute a successful-looking summary.
- Built-in AI is local to the browser. The Gemini fallback sends selected text to Google's API only after explicit per-request consent; its API key is stored in `chrome.storage.local` and must never be logged. Do not add other network calls, third-party AI dependencies, or API-key handling without following the consent and privacy requirements in `AGENTS.md`.
- The content script currently logs selected text to the page console for the user's explicit debugging request. Do not add further logs of selected or saved content; remove or gate this existing diagnostic if the debugging need ends.
- When adding or changing a feature, follow `.github/skills/feature-console-verification/SKILL.md` for structured, privacy-safe console diagnostics and synthetic-data verification.
- Keep extension permissions aligned with the actual manifest and the selection-button flow. Any new host access or API permission needs a concrete feature reason and a corresponding manifest change.
