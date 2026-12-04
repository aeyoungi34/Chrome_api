---
name: feature-console-verification
description: Use when adding or changing ClipMind features that need observable console diagnostics to verify inputs, processing, outputs, or failures.
---

# Feature console verification

When implementing a feature, make its important data-flow checkpoints verifiable in the relevant DevTools console. Keep diagnostics useful during development without exposing users' content or credentials.

## Workflow

1. Identify the feature's input, validation, processing, result, and failure checkpoints.
2. Add concise structured `console.debug` diagnostics at the boundaries needed to verify that the expected data shape and state passed through the feature.
3. Log safe metadata such as operation name, status, item or character counts, supported-language code, availability state, and sanitized error type. Use a consistent feature prefix, for example `[ClipMind:summary]`.
4. To verify actual content transformations, use synthetic fixture text and inspect the resulting output in a local development session. Do not print real selected text, summaries, translations, saved records, page titles, full URLs, API keys, or raw message payloads.
5. For failures, report the operation and a safe error category/name; don't dump arbitrary error objects or exception messages that may contain input data or credentials.
6. Run the smallest available checks and exercise the feature with representative synthetic input. Confirm that diagnostics distinguish success, validation rejection, unavailable APIs, and processing failures.
7. Keep routine diagnostics at `console.debug` level and avoid duplicate logs on repeated UI events. If a temporary log needs raw content to investigate a specific user-approved issue, scope it to that investigation, use synthetic data where possible, and remove it or make the opt-in and redaction explicit before finishing.

## Diagnostic shape

Use an event and safe fields instead of logging the full input or result:

```js
console.debug("[ClipMind:feature-name]", {
  event: "input-validated",
  status: "success",
  characterCount: Array.from(text).length,
});
```

Choose fields that help verify the feature's contract. Do not add a generic logging abstraction for a single feature; reuse an existing project helper only if one is already established.
