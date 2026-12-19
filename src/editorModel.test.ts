import { describe, expect, it } from "vitest";
import {
  createQrLayer,
  createStickerLayer,
  createTextLayer,
  duplicateLayer,
  moveLayer,
  removeLayer,
  updateLayer,
} from "./editorModel";

describe("editor document operations", () => {
  it("updates and removes a layer without changing the others", () => {
    const text = createTextLayer("Hello");
    const qr = createQrLayer("https://example.com");
    const document = { layers: [text, qr] };

    const updated = updateLayer(document, text.id, { x: 80 });
    expect(updated.layers[0].x).toBe(80);
    expect(updated.layers[1]).toBe(qr);
    expect(removeLayer(updated, text.id).layers).toEqual([qr]);
  });

  it("duplicates next to the source with a new unlocked id", () => {
    const text = { ...createTextLayer("Hello"), locked: true };
    const result = duplicateLayer({ layers: [text] }, text.id);

    expect(result.duplicatedId).not.toBe(text.id);
    expect(result.document.layers).toHaveLength(2);
    expect(result.document.layers[1].locked).toBe(false);
    expect(result.document.layers[1].x).toBe(text.x + 16);
  });

  it("moves layers forward and backward in print order", () => {
    const first = createTextLayer("First");
    const second = createTextLayer("Second");

    const forward = moveLayer({ layers: [first, second] }, first.id, "forward");
    expect(forward.layers.map((layer) => layer.id)).toEqual([second.id, first.id]);
    expect(moveLayer(forward, first.id, "backward").layers.map((layer) => layer.id)).toEqual([
      first.id,
      second.id,
    ]);
  });

  it("fits image stickers without distorting their aspect ratio", () => {
    const sticker = createStickerLayer("nelko:123", {
      width: 200,
      height: 100,
    });

    expect(sticker.width).toBe(92);
    expect(sticker.height).toBe(46);
  });
});
