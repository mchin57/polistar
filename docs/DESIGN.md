# Polistar: design

A local app for storyboarding a world. One person uses it in the browser, and Claude can use it through a command line tool at the same time.

## Ideas that everything else follows from

1. **One tree.** Every planet, empire, person and scene is an Entity in one tree. Each has a document, a few fields and a board. Its children always have a card on its board. Things from elsewhere can be put on a board as a shortcut.
2. **One way to change things.** Every change is a list of ops (`shared/ops.ts`) applied by one function, `applyOps`, in the browser, the server and the tests. The person and Claude therefore have the same abilities and share one undo history.
3. **Plain files.** Documents are Markdown files on disk. No account, no network.
4. **Suggest, never demand.** Types offer fields and questions. All of them can stay empty.

5. **Reading order is not place.** `World.folders` holds books and sections; `Entity.shelf` puts a document in one, or under another document (a subchapter). The tree says where something is on the map, the shelf when it is read. Changed by `folder.*` and `shelf.place`; read through `shared/shelf.ts`.

## Layout of the code

- `shared/` pure logic, no DOM and no Node APIs: `types.ts`, `ops.ts`, `layout.ts`, `entityTypes.ts`, `library/`, `checks.ts`, `text.ts`, `shelf.ts` (books), `piece.ts` (My assets: copying a thing out of one world and into another)
- `server/` Node 24 runs the TypeScript directly (type stripping: no enums, no parameter properties, imports need `.ts`; type-only imports need `import type`). No web framework.
- `cli/polistar.ts` what Claude's skill calls
- `src/` React app (Vite). `src/art/` draws the procedural pictures.

## Storage

`data/` (override with `POLISTAR_DATA`), ignored by git:

    data/worlds/<world-id>/world.json     everything except documents
    data/worlds/<world-id>/docs/<entity-id>.md
    data/worlds/<world-id>/assets/<name>.png|jpg|webp|gif
    data/worlds/<world-id>/history.json   last 200 change sets with inverse patches
    data/worlds/<world-id>/backups/       up to 20 hourly copies of world.json + docs, as .zip
    data/library/<my-id>.json             My assets, shared by all worlds; pictures in data/library/pictures
    data/trash/                           deleted worlds
    data/view.json                        what the person is looking at
    data/server.json                      { port, pid }

Writes go to a temporary file and are then renamed over the old one (retry on EPERM/EBUSY: Windows virus scanners hold files). Saving is debounced by 150 ms and flushed on exit. The server is the only writer.

## Obsidian import

`server/vault.ts` reads the files (never writes there), `server/obsidian.ts` turns their text into ops and is where every translation rule lives. It always makes a new world. Folders and notes become entities; a note named like its folder becomes the folder's own page. Embedded notes are copied in as quotes, `%% comments %%` become sticky notes, canvases become boards, properties become fields, dates, and, when they link to a note, connections.

## HTTP API (127.0.0.1:5200, `POLISTAR_PORT` overrides)

All errors: `{ "error": "sentence a person can read" }` with a 4xx/5xx status. OpError is 422.

| | |
|---|---|
| `GET /api/health` | `{ app: "polistar", version, dataDir }` |
| `GET /api/worlds` | `WorldInfo[]`, most recently updated first |
| `POST /api/worlds` | `{ name, template: "blank" \| "example" }` → `WorldInfo` |
| `DELETE /api/worlds/:id` | moves it to `data/trash` |
| `GET /api/worlds/:id` | full `World` |
| `POST /api/worlds/:id/ops` | `{ ops: LooseOp[], actor, label?, clientId?, changeId?, expectDocRev?: Record<entityId, number> }` → `{ rev, ids }`. `ids` maps each `ref` to its id, and `"0"`, `"1"`… to the id made by that create op. 409 `{ error, docRev }` when a document moved on. All or nothing. |
| `POST /api/worlds/:id/undo`, `/redo` | `{ actor }` → `{ rev, label }`; 409 when there is nothing to undo |
| `GET /api/worlds/:id/history` | `HistoryEntry[]`, newest first |
| `GET /api/worlds/:id/events` | SSE. `change`: `{ rev, patches, actor, label, clientId, changeId }`; `goto`: `{ entityId, mode }` |
| `POST /api/worlds/:id/goto` | `{ entityId, mode? }` moves the person's screen there |
| `GET /api/view`, `PUT /api/view` | `ViewState` |
| `POST /api/worlds/:id/assets` | raw image body, `Content-Type: image/…` → `{ name }` (hash-based name; max 25 MB; png, jpg, webp, gif only, checked by magic bytes) |
| `GET /api/worlds/:id/assets/:name` | the file, cached forever |
| `GET /api/worlds/:id/export` | `.zip`: `world.json`, `assets/`, `pages/` with the tree as readable Markdown folders, and `books/` with each book as one file |
| `GET /api/vaults` | Obsidian vaults this computer knows of (from Obsidian's own `obsidian.json`; `POLISTAR_OBSIDIAN` overrides) |
| `POST /api/vaults/preview` | `{ path }` → what each note would become, what cannot come along. Changes nothing. |
| `POST /api/vaults/import` | `{ path, name?, types? }` → `{ world, left, missing }`. `types` corrects guesses by path; `""` leaves out. |
| `GET /api/library` | My assets, newest first |
| `POST /api/library?name=&type=` | raw image body → an asset made from that picture |
| `POST /api/library/:id` | `{ name?, removed? }`; removing only hides it, so it can be undone |
| `GET /api/library/pictures/:name` | a picture of one of My assets |
| `POST /api/worlds/:id/save-asset` | `{ entityId, name? }` saves it, with everything inside, to My assets |
| `POST /api/worlds/:id/lend` | `{ assetId }` copies its pictures into the world and returns the asset; `pieceOps` then makes the ops that add it |
| `POST /api/import` | that `.zip` → `WorldInfo` (new id if taken) |

Everything else is served from `dist/`, with `index.html` as the fallback.

Safety: listens on 127.0.0.1 only. Refuses requests whose `Host` is not localhost/127.0.0.1, and writes whose `Origin` is present and not local, so web pages cannot reach it. World ids and asset names are checked against a strict pattern before touching the disk.

The server applies ops with immer's `produceWithPatches`, stores patches and inverse patches in history, bumps `rev` by one per change set (undo and redo also bump it) and broadcasts the patches. Continuous typing by one person in one document is kept as one history entry (pauses under 2 minutes, 10 minutes at most).

Font and size are stored in the Markdown as `<span style="font-family: …; font-size: …pt">`, underline as `<u>`.
