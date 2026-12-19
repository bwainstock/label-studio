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
| `src/stickerCatalog.ts` | sticker definitions and data URLs | Original monochrome SVG assets |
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

Stickers are local SVG definitions designed for monochrome thermal output.
Prefer simple silhouettes and thick strokes that survive 203-DPI printing.

## Completion criteria

Editor changes are complete when:

- Document operations have focused tests.
- Undo/redo remains valid.
- Layer order matches canvas and print order.
- Desktop and phone-sized canvases fit without affecting export.
- Selection handles never appear in thermal preview or print output.
