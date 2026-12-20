import { describe, expect, it } from "vitest";
import { getSticker } from "./stickerCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackAssetSource,
  stickerPackStickerId,
} from "./stickerPackCatalog";

describe("sticker catalog", () => {
  it("resolves bundled sticker-pack assets through the unified lookup", () => {
    const asset = STICKER_PACK_CATALOG.assets[0];
    const sticker = getSticker(stickerPackStickerId(asset));

    expect(sticker).toEqual({
      id: stickerPackStickerId(asset),
      name: asset.name,
      imageSource: stickerPackAssetSource(asset),
      naturalWidth: asset.width,
      naturalHeight: asset.height,
    });
  });

  it("resolves authorized Open Stickers artwork", () => {
    const asset = STICKER_PACK_CATALOG.assets.find(
      (candidate) => candidate.packId === "open-stickers",
    );
    expect(asset).toBeDefined();
    if (!asset) return;

    expect(getSticker(stickerPackStickerId(asset))).toEqual({
      id: stickerPackStickerId(asset),
      name: asset.name,
      imageSource: stickerPackAssetSource(asset),
      naturalWidth: asset.width,
      naturalHeight: asset.height,
    });
  });

  it("marks Game Boy Camera artwork as a label frame", () => {
    const asset = STICKER_PACK_CATALOG.assets.find(
      (candidate) => candidate.packId === "game-boy-camera-frames",
    );
    expect(asset).toBeDefined();
    if (!asset) return;

    expect(getSticker(stickerPackStickerId(asset))).toMatchObject({
      naturalWidth: 160,
      naturalHeight: 144,
      frameInset: 16,
    });
  });
});
