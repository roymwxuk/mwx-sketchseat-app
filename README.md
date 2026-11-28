# SketchSeat web app

The browser frontend for SketchSeat, a restaurant table-booking portfolio project. Customers book a table that fits their party, or one bar seat per guest at a bar counter. This repository holds the floor plan editor, the customer booking view and the staff reservation view. The booking API, database and AI extraction are in the separate SketchSeat API repository.

The app is plain TypeScript, HTML and CSS with no framework and no npm dependencies. The build strips TypeScript types with Node's built-in `stripTypeScriptTypes`, so it does not type-check.

## Run locally

You need Node.js 22.13 or later and a running SketchSeat API (by default on `http://localhost:8080`).

```sh
npm run build    # writes dist/
npm run dev      # serves dist/ on http://localhost:3000
```

The dev server serves `dist/` and forwards `/restaurants/` to the API, like the Nginx image does. Run `npm run build` again after changing files in `src/` or `public/`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port the dev server listens on (loopback only) |
| `API_PORT` | `8080` | Port of the API on `127.0.0.1` |

## Docker image

```sh
docker build -t sketchseat-app .
```

The image builds `dist/` with Node and serves it with Nginx on port 80. Nginx forwards `/restaurants/` to `http://api:8080`, so run it on a Docker network where the API container is reachable as `api`, as the API repository's Compose file does. Uploads up to 6 MB are allowed through the proxy.

## What's in the app

- **Book a table.** Customers enter their customer token, a date, a time and the party size, then pick a table or one bar seat per guest. Tables too small for the party are greyed out. The map shows a standard plan (standard tables, chairs and bar counters at the drawn positions) or the restaurant's original drawing.
- **Staff reservations.** Staff mark tables or bar seats reserved for a slot and cancel their own reservations.
- **Floor plan editor.** Upload a PNG or JPEG floor plan, then place tables (Table for 1 to 8), bar seats and doors. Edit labels, capacity (1 to 8 for a table), shape and bar number, then save a draft and publish it. Undo goes back up to 50 steps. **AI mapping** proposes tables, seats, bars, the room outline and doors from the drawing, for review before they are added.
- **Language.** English and Japanese. Switch with **EN / 日本語** in the header, or use `?lang=ja` / `?lang=en`.

Customer and administrator tokens stay in memory and are never written to browser storage. The browser stores only reservation IDs and display details, plus view preferences such as language and map size.

## Project layout

| Path | Contents |
| --- | --- |
| `src/index.html` | Page structure; static text is marked with `data-i18n` attributes |
| `src/main.ts` | All app logic: API calls, editor, booking, standard plan drawing |
| `src/i18n.ts` | Every UI string in English and Japanese |
| `src/styles.css` | Styles |
| `public/` | Favicon and logo, copied to the site root |
| `build.mjs` | Build script: copies files and strips TypeScript types into `dist/` |
| `dev-server.mjs` | Local server that stands in for `nginx.conf` |
| `Dockerfile`, `nginx.conf` | Production image |

## API contract

The app calls the API under `/restaurants/1`. Requests and responses are JSON, typed by hand in `src/main.ts`, so keep them in step with the API. Two limits are duplicated on both sides: a table seats at most 8 (`maxTableCapacity`), and a party is at most 20 (`maxParty`).

Messages from the API, such as error details and AI failures, are shown in English in both languages.

## Documentation

[Architecture decision records](docs/adr/README.md) for the web app: the standard plan view ([0008](docs/adr/0008-standardised-floor-plan-view.md), [0009](docs/adr/0009-standard-plan-keeps-drawn-positions.md), [0010](docs/adr/0010-standard-plan-matches-drawing-size.md)), [editor undo (0019)](docs/adr/0019-editor-undo.md) and the [English and Japanese UI (0020)](docs/adr/0020-english-and-japanese-ui.md). Product-wide records, the roadmap and phase notes are in the API repository.
