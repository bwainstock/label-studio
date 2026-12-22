import { describe, expect, it } from "vitest";
import {
  createPhotoLayer,
  createStickerLayer,
  type EditorDocument,
} from "./editorModel";
import {
  createPhotoBoothSticker,
  PHOTO_BOOTH_FRAME_ASSETS,
  PHOTO_BOOTH_STICKER_ASSETS,
  replacePhotoBoothFrame,
  selectedPhotoBoothFrameId,
} from "./photoBooth";
import { stickerPackStickerId } from "./stickerPackCatalog";

describe("photo booth frames", () => {
  it("replaces the active frame without removing the photo or decorations", () => {
    const photo = createPhotoLayer("blob:photo", 1200, 900, {
      x: 0,
      y: 0,
      width: 406.4,
      height: 304.8,
    });
    const decoration = createStickerLayer(
      stickerPackStickerId(PHOTO_BOOTH_STICKER_ASSETS[0]),
    );
    const document: EditorDocument = { layers: [photo, decoration] };
    const firstId = stickerPackStickerId(PHOTO_BOOTH_FRAME_ASSETS[0]);
    const secondId = stickerPackStickerId(PHOTO_BOOTH_FRAME_ASSETS[1]);

    const framed = replacePhotoBoothFrame(document, firstId, 406.4, 304.8);
    const replaced = replacePhotoBoothFrame(framed, secondId, 406.4, 304.8);

    expect(replaced.layers.slice(0, 2)).toEqual([photo, decoration]);
    expect(replaced.layers).toHaveLength(3);
    expect(replaced.layers[2]).toMatchObject({
      kind: "sticker",
      stickerId: secondId,
      width: 406.4,
      height: 304.8,
      locked: true,
    });
    expect(selectedPhotoBoothFrameId(replaced)).toBe(secondId);
  });
  it("supports choosing no frame", () => {
    const firstId = stickerPackStickerId(PHOTO_BOOTH_FRAME_ASSETS[0]);
    const framed = replacePhotoBoothFrame({ layers: [] }, firstId, 400, 300);

    expect(replacePhotoBoothFrame(framed, null, 400, 300).layers).toEqual([]);
  });
});

describe("photo booth stickers", () => {
  it("uses a small curated library and places repeated stickers apart", () => {
    expect(PHOTO_BOOTH_STICKER_ASSETS).toHaveLength(18);

    const first = createPhotoBoothSticker(
      PHOTO_BOOTH_STICKER_ASSETS[0],
      0,
      406.4,
      304.8,
    );
    const second = createPhotoBoothSticker(
      PHOTO_BOOTH_STICKER_ASSETS[1],
      1,
      406.4,
      304.8,
    );

    expect(first.x).not.toBe(second.x);
    expect(first.y).not.toBe(second.y);
    expect(first.stickerId).not.toBe(second.stickerId);
  });
});
