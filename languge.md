# Homepage language selector

The homepage opens in English. **Select Language** switches the homepage and its shared header, footer, and controls to Hindi or Kannada. Official course names, course IDs, prices, and links are preserved. The sign-in, dashboard, Recommendation, and External Data pages retain their existing language. Chatbot answers and visitor-entered text follow their existing flows.

## How translation works

```text
React → GET /api/homepage/translations/hi or /kn → Express → MCP translate_homepage
```

Express discovers `translate_homepage` before using it. The bundled server at `backend/src/mcp/translationServer.js` runs locally over stdio and looks up the supplied English text in `backend/src/mcp/homepageTranslations.tsv`. It has no network service or credential requirement. The catalog contains the original English phrases and their Hindi and Kannada translations. When editing homepage copy, update the English phrase in both React and the catalog and supply both translations.

Express sends a batch of public English phrases with `sourceLanguage: "en"` and `targetLanguage: "hi"` or `"kn"`. The tool returns `{ "translations": [...] }` in input order. Keep placeholders like `{title}` and `{count}` unchanged. The browser supplies only the language code. English is rendered directly and can be selected while MCP is unavailable.

## Start locally

Use Node.js 22.12 or newer. **In `backend/`**, add your usual LMS settings to `.env` if needed. The default translation setup needs no extra environment variables.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run dev
```

**Expected** — Express prints its local listening address, usually `http://127.0.0.1:3001`. The MCP process starts on the first translation request for each language.

**In a separate terminal in `frontend/`**, start Vite.

```powershell
npm ci
npm run dev
```

**Expected** — Vite prints the homepage URL, usually `http://localhost:5173/`.

### Optional alternate MCP server

Set the appropriate variables in `backend/.env`, then restart Express. Use a server that advertises `translate_homepage` and implements the same input and output contract for Hindi and Kannada.

| Variable | Purpose |
| --- | --- |
| `TRANSLATION_MCP_URL` | Streamable HTTP endpoint. Takes precedence over stdio settings. |
| `TRANSLATION_MCP_TOKEN` | Optional bearer token for that endpoint. Keep it in the backend environment. |
| `TRANSLATION_MCP_COMMAND` | Executable for an alternate local stdio server. |
| `TRANSLATION_MCP_ARGS` | JSON array of string arguments for that command. Defaults to `[]`. |

## Cache, preference, and recovery

Each Express process caches valid translations by language and a SHA-256 version of the ordered English copy. Concurrent requests for the same language share one MCP call. Restarting Express clears the cache. Changes to the English catalog produce a new version. Restart Express after changing translations or MCP settings. Failed or incomplete results are never cached.

The browser stores the last successful language choice locally. A refresh requests the saved language again and sets the document `lang` when the translation is displayed. If MCP fails, the page stays in the language it was already displaying and offers **Retry**. With a saved preference and an outage during a fresh page load, the initial English page remains available until retry succeeds.

## Verify and troubleshoot

1. Open the homepage at desktop and mobile widths. Use `Tab` to reach **Select Language** and switch through English, हिन्दी, and ಕನ್ನಡ. Expect the headings, navigation, course descriptions, form labels, and footer to change without a reload. Inspect `<html lang>` for `en`, `hi`, or `kn`.
2. Refresh after selecting Hindi or Kannada. Expect the saved language to return. Open SignIn or the admissions dashboard and confirm those pages are in English.
3. **In `backend/`**, run `npm test`. Expect the translation tests to pass for both languages, cached results, an unavailable MCP server, and recovery.
4. To test an outage in the browser, keep Vite running and stop Express. **In `backend/`**, set `$env:TRANSLATION_MCP_COMMAND = 'missing-translation-mcp'` and run `npm run dev`. Choose Hindi or Kannada. Expect the page to keep its current language and show **Retry**. Stop Express again, run `Remove-Item Env:TRANSLATION_MCP_COMMAND`, then run `npm run dev` and press **Retry**. Expect the requested language to appear.

If Express reports a translation MCP failure, check that the bundled server files exist or that your alternate endpoint is reachable and advertises the tool. A translation response must include one nonempty string per supplied phrase with the same placeholders. The MCP request has an eight-second deadline.
