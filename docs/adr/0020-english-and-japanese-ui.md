# 0020. The web app is available in English and Japanese, from an in-house message catalog

- Status: Accepted
- Date: 2026-11-28

## Context

The demo restaurant is in Asia/Tokyo, and owners and guests in Japan should be able to use SketchSeat in Japanese. Until now every UI string was hard-coded in English, in `app/src/index.html` and `app/src/main.ts`. The front end has no framework, no bundler and no runtime dependencies: `build.mjs` only strips TypeScript types and copies files. Many messages contain counts and English plurals ("2 bar seats", "1 seat counted"), and Japanese word order differs, so translating fixed fragments and joining them would not read naturally.

## Decision

- **Two languages, English and Japanese.** An **EN / 日本語** switch at the end of the header changes the language in place. The page does not reload, so unsaved editor changes, the undo history and AI suggestions are kept.
- **Choosing the language.** In order: `?lang=ja` or `?lang=en` in the URL; the last choice, stored in the browser as `sketchseat-lang`; otherwise Japanese when the browser prefers `ja`, else English. `<html lang>` follows the choice.
- **One message catalog, `app/src/i18n.ts`.** It holds an English and a Japanese table with the same keys. The Japanese table is typed as `typeof en`, so a missing or mistyped message fails the type check. A message containing values is a function, such as `selectPrompt(party)` or `summary(tables, bars)`, so each language builds the whole sentence with its own word order and plurals.
- **Static text** in `index.html` is marked with `data-i18n="key"` (text) and `data-i18n-alt`, `-aria-label`, `-title` or `-placeholder` (attributes). Label text next to an input is wrapped in a `<span>` so the input is untouched. The English text stays in the HTML as the fallback.
- **Dynamic text** in `main.ts` reads `m.<key>`, a live module binding that follows the current language. On a switch, `relocalize()` applies the static text again and redraws the views that hold text: route titles, buttons, the item list, the add-item menu, AI suggestions and the reservation list.
- **Saved reservations** keep their place labels (`places`) and party size, so the list in the browser shows "· party of 2" or "· 2名" in the current language. Older entries keep their stored English label.
- **Terminology.** Bar seats are カウンター席. Door kinds are 片開き, 両開き and 引き戸, and the handing keeps the LH / RH labels with a Japanese explanation, matching ADR 0018 (API repository). The door-label check for entrances already accepts 入口 and 玄関.
- **Japanese typography.** `:lang(ja)` prefers Japanese system fonts (Hiragino Sans, Noto Sans JP, Yu Gothic UI, Meiryo) and drops the negative heading letter-spacing tuned for Latin text.
- **Build.** `build.mjs` turns each TypeScript module (`main.ts`, `i18n.ts`) into a `.js` file beside it, and `main.ts` imports `./i18n.js`. The Dockerfile already copies the whole `src/` folder.

## Alternatives considered

- **An i18n library such as i18next.** It brings ICU plurals and more, but adds a runtime dependency and a bundling step to a front end that has neither, for two languages whose needs are covered by plain functions.
- **A separate HTML page per language.** It needs no script for static text, but all dynamic messages live in `main.ts` anyway, and switching would reload the page and lose unsaved editor work.
- **Server-side translation.** The UI is static files behind nginx, and most text is built in the browser, so the server cannot translate it.
- **Leaving it to browser page translation.** Machine translation mangles short labels and table names such as "T1 · 2", and redraws the page whenever the view changes.
- **Translating sentence fragments and concatenating.** This is what the English code did. It cannot express Japanese word order, so whole sentences are translated instead.

## Consequences

- Owners and guests can use the full UI in Japanese, and a link such as `http://localhost:3000/?lang=ja` opens it directly.
- New UI text must be added to both tables in `i18n.ts`. The type check (`tsc --strict`) catches a key missing from the Japanese table. Translation quality is reviewed by people.
- Messages produced by the API, such as problem details for failed requests and AI extraction errors, are still English and are shown as they arrive. Translating them would need error codes from the API, or translation on the API side.
- Status messages already on screen stay in the old language until the next action. Undo step names keep the language they were recorded in.
- `npm run dev` now serves `index.html` for `/` with a query string, so `/?lang=ja` works locally as it does behind nginx.
