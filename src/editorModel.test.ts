import { describe, expect, it } from "vitest";
import {
  appendGraffitiGesture,
  clearGraffitiLayer,
  createGraffitiLayer,
  createLabelFrameLayer,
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
    const sticker = createStickerLayer("pack:open-stickers:technologies-it-1", {
      width: 200,
      height: 100,
    });

    expect(sticker.width).toBe(92);
    expect(sticker.height).toBe(46);
  });

  it("creates a frame sticker that covers the complete label", () => {
    const frame = createLabelFrameLayer(
      "pack:game-boy-camera-frames:normal-frame-01",
      406.4,
      609.6,
    );

    expect(frame).toMatchObject({
      kind: "sticker",
      x: 0,
      y: 0,
      width: 406.4,
      height: 609.6,
      scaleX: 1,
      scaleY: 1,
    });
  });

  it("appends and clears graffiti gestures immutably", () => {
    const layer = createGraffitiLayer();
    const document = { layers: [layer] };
    const gesture = {
      id: "gesture-1",
      tool: "pen" as const,
      width: 6,
      points: [{ x: 10, y: 12 }],
    };

    const updated = appendGraffitiGesture(document, layer.id, gesture);
    expect(updated).not.toBe(document);
    expect(updated.layers[0]).toMatchObject({ gestures: [gesture] });
    expect(layer.gestures).toEqual([]);

    const cleared = clearGraffitiLayer(updated, layer.id);
    expect(cleared.layers[0]).toMatchObject({ gestures: [] });

    const locked = {
      layers: [{ ...updated.layers[0], locked: true }],
    };
    expect(appendGraffitiGesture(locked, layer.id, gesture)).toBe(locked);
    expect(clearGraffitiLayer(locked, layer.id)).toBe(locked);
  });
});
