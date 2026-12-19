# Architecture

Read this document when changing the editor model, canvas, templates, stickers,
history, selection, or responsive layout.

## Module map

| Module | Interface | Responsibility |
|---|---|---|
| `src/editorModel.ts` | `EditorDocument`, layer constructors, layer operations | Ordered printable objects and immutable document changes |
| `src/useHistoryState.ts` | `state`, `setState`, `undo`, `redo` | Bounded document history |
| `src/LabelCanvas.tsx` | `LabelCanvasHandle` and document props | Interactive Konva rendering, selection transforms, snapping, centering, and full-resolution export |
| `src/templates.ts` | `EDITOR_TEMPLATES` | Replaces the editable document with a preset while preserving an uploaded photo |
| `src/stickerCatalog.ts` | sticker lookup and image sources | Original SVGs plus registered Nelko materials |
| `src/nelkoMaterialCatalog.ts` | local catalog loader and stable Nelko sticker IDs | Validates the generated catalog and resolves same-origin artwork |
| `src/offlineCache.ts` | offline preparation state and cache orchestration | Registers the service worker and resumably caches the shell and material library |
| `public/service-worker.js` | same-origin cache-first/network-first routing | Serves the editor and material assets after connectivity is removed |
| `src/App.tsx` | page UI | Coordinates editor modules, printer connection, preview, and controls |

## Editor document

`EditorDocument.layers` is the authoritative print order. Earlier elements are
behind later elements. Every printable object has:

- Stable `id`
- Position, rotation, and scale
- Locked and hidden state
- A discriminated `kind`

Supported layer kinds are photo, text, QR, and sticker. Add new printable
objects to this union rather than creating parallel state in `App.tsx`.

Document operations return a new document. This keeps history, undo/redo, and
tests on the same seam used by the UI.

## Rendering flow

1. `App.tsx` computes design dimensions from media and orientation.
2. `LabelCanvas` renders logical editor pixels at 4 px/mm.
3. CSS scales the stage to the available viewport without changing logical
   coordinates.
4. Export hides transform handles and rasterizes at 203 DPI.
5. Export rotates artwork when design orientation differs from physical media.

Responsive scaling is display-only. Print resolution and layer coordinates must
remain independent from screen size.

## Templates and stickers

Templates operate on complete documents and declare their target media and
orientation. They keep the existing photo as the back layer and replace other
objects with the template overlays.

Stickers are local assets designed for monochrome thermal output. The original
set is defined as inline SVG. The authorized Nelko material library is synced
into `public/nelko-materials`, loaded from the same origin, and paginated in the
picker so thousands of images are never mounted at once.

Prefer simple silhouettes and thick strokes that survive 203-DPI printing.
Bitmap sticker layers preserve the source aspect ratio when first placed.

## Offline availability

The app automatically prepares itself for offline use after first load. The
current app shell and versioned material URLs are stored in Cache Storage.
Partial material downloads resume on the next visit, and the header reports
progress until all assets are available. Users should wait for **Ready offline**
before removing connectivity.

Navigation and the catalog use network-first service-worker handling so a new
deployment is discovered while online. Hashed application assets and material
files use cache-first handling, with SHA-derived material query versions to
prevent stale artwork after a catalog refresh.

## Completion criteria

Editor changes are complete when:

- Document operations have focused tests.
- Undo/redo remains valid.
- Layer order matches canvas and print order.
- Desktop and phone-sized canvases fit without affecting export.
- Selection handles never appear in thermal preview or print output.
