# Architecture

Read this document when changing the editor model, canvas, stickers, history,
selection, or responsive layout.

## Module map

| Module | Interface | Responsibility |
|---|---|---|
| `src/editorModel.ts` | `EditorDocument`, layer constructors, layer operations | Ordered printable objects and immutable document changes |
| `src/useHistoryState.ts` | `state`, `setState`, `undo`, `redo` | Bounded document history |
| `src/graffiti.ts` | graffiti brush, gesture, and spray-dot functions | Deterministic pen sampling and spray generation |
| `src/frameLayout.ts` | `createFrameSlices` | Fits transparent-center frame stickers by uniformly scaling corners and tiling edges |
| `src/LabelCanvas.tsx` | `LabelCanvasHandle` and document props | Interactive Konva rendering, graffiti input, selection transforms, snapping, centering, and full-resolution export |
| `src/stickerCatalog.ts` | sticker lookup and image sources | Unified licensed sticker-pack lookup |
| `src/stickerPackCatalog.ts` | pack metadata, stable IDs, and image sources | Validates licensed local packs and resolves SHA-versioned same-origin artwork |
| `src/theme.ts` | theme options and persisted preference helpers | Keeps the original interface as the default and validates locally stored visual theme choices |
| `src/offlineCache.ts` | offline preparation state and cache orchestration | Registers the service worker and resumably caches the shell and sticker libraries |
| `public/service-worker.js` | same-origin cache-first/network-first routing | Serves the editor and sticker assets after connectivity is removed |
| `src/photoBooth.ts` | photo booth document operations and curated assets | Replaces frames and positions child-friendly sticker choices without creating a second document model |
| `src/PhotoBoothMode.tsx` | mode chooser and guided photo flow | Presents camera, frame, sticker, preview, and print steps on top of the shared editor and print pipeline |
| `src/App.tsx` | page UI | Coordinates editor modules, printer connection, preview, and controls |

## Editor document

`EditorDocument.layers` is the authoritative print order. Earlier elements are
behind later elements. Every printable object has:

- Stable `id`
- Position, rotation, and scale
- Locked and hidden state
- A discriminated `kind`

Supported layer kinds are photo, text, QR, sticker, and graffiti. Add new printable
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

On phones, the editor is a fixed viewport shell. Opening Setup, Add, or Layers
resizes the canvas into a persistent preview dock above the scrolling tool
sheet, so the complete label remains visible and the page itself never scrolls.

## Photo booth mode

The start screen chooses between the full label editor and Photo Booth. Photo
Booth starts with 4 × 3-inch media and guides the user through camera, frame,
sticker, and print steps. The grown-up setup can change the standard media size
and design orientation. On iPad, entering Photo Booth and rotating the viewport
updates the design orientation to match. It uses the same `EditorDocument`,
`LabelCanvas`, thermal preview, and Bluetooth print path as the full editor.
The camera fills its stage, with floating capture controls and a three-second
countdown before each photo.

Camera photos and frame layers are locked in Photo Booth so the sticker step
only exposes movable decorations. Printer connection, media confirmation, and
copy count stay behind the grown-up control. Changing media refills the locked
photo, refits the frame, and preserves decoration placement proportionally.
The print step shows the actual paced BLE send percentage until the job is
fully delivered.

## Interface themes

The setup panel owns the visual theme preference. `src/theme.ts` defines the
allowed theme IDs and validates the locally stored choice; `App.tsx` applies the
active ID to the document root. Theme styles may change presentation only and
must not alter canvas dimensions, document state, export, or print behavior.

## Stickers

Stickers are local assets designed for monochrome thermal output. The Open
Peeps, Open Stickers, and Game Boy Camera Frames packs are stored in
`public/sticker-packs` with source and license metadata.

The picker requires a category before showing artwork, and large categories
are paginated so only a bounded set of images is mounted.

Prefer simple silhouettes and thick strokes that survive 203-DPI printing.
Sticker layers preserve the source aspect ratio when first placed. Keep vector
art as SVG when it is already transparent and monochrome; the print pipeline
performs the final luminance and threshold or dither conversion.

Frame stickers additionally declare a uniform source inset. They start at the
label bounds, keep the center transparent, scale every source pixel uniformly,
keep each complete edge centered once, and tile only its outer bands to fill
the destination aspect ratio. Changing label size or orientation refits frame
stickers to the full design.

## Graffiti

Graffiti is one movable editor layer containing ordered gestures. A completed
gesture is the history seam: pointer movement stays as a local canvas draft,
then mouse/touch release commits one immutable document change.

Pen gestures store sampled points and width. Spray gestures additionally store
a pattern and seed; `graffiti.ts` regenerates the same dots for editor display,
thermal preview, undo/redo, and print. Never use render-time randomness.

## Offline availability

The app automatically prepares itself for offline use after first load. The
current app shell and versioned sticker URLs are stored in Cache Storage.
Partial sticker downloads resume on the next visit, and the header reports
progress until all assets are available. Users should wait for **Ready offline**
before removing connectivity.

Navigation uses network-first service-worker handling so a new deployment is
discovered while online. Hashed application assets and sticker files use
cache-first handling, with SHA-derived query versions to prevent stale artwork
after a catalog refresh.

## Completion criteria

Editor changes are complete when:

- Document operations have focused tests.
- Graffiti gestures remain deterministic and undo one gesture at a time.
- Undo/redo remains valid.
- Layer order matches canvas and print order.
- Desktop and phone-sized canvases fit without affecting export.
- Selection handles never appear in thermal preview or print output.
