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
});
