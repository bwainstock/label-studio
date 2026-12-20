import { describe, expect, it } from "vitest";
import {
  parseStickerPackCatalog,
  stickerPackAssetSource,
  stickerPackStickerId,
} from "./stickerPackCatalog";

const catalog = {
  schemaVersion: 1,
  packs: [
    {
      id: "open-peeps",
      name: "Open Peeps",
      creator: "Pablo Stanley",
      sourceUrl: "https://openpeeps.com/",
      licenseName: "CC0 1.0",
      licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
      categories: [{ id: "standing", name: "Standing" }],
    },
  ],
  assets: [
    {
      id: "alex",
      packId: "open-peeps",
      categoryId: "standing",
      name: "Alex",
      width: 512,
      height: 768,
      file: "open-peeps/standing/alex.svg",
      bytes: 1234,
      sha256: "a".repeat(64),
    },
  ],
};

describe("sticker pack catalog", () => {
  it("creates stable ids and versioned same-origin sources", () => {
    const parsed = parseStickerPackCatalog(catalog);
    const asset = parsed.assets[0];

    expect(stickerPackStickerId(asset)).toBe("pack:open-peeps:alex");
    expect(stickerPackAssetSource(asset)).toBe(
      "/sticker-packs/open-peeps/standing/alex.svg?v=aaaaaaaaaaaa",
    );
  });

  it("rejects assets outside a pack's declared categories", () => {
    expect(() =>
      parseStickerPackCatalog({
        ...catalog,
        assets: [{ ...catalog.assets[0], categoryId: "sitting" }],
      }),
    ).toThrow("references unknown category");
  });

  it("preserves valid frame inset metadata", () => {
    const parsed = parseStickerPackCatalog({
      ...catalog,
      assets: [{ ...catalog.assets[0], frame: { inset: 16 } }],
    });

    expect(parsed.assets[0].frame).toEqual({ inset: 16 });
  });

  it("rejects a frame inset that consumes the image", () => {
    expect(() =>
      parseStickerPackCatalog({
        ...catalog,
        assets: [{ ...catalog.assets[0], frame: { inset: 256 } }],
      }),
    ).toThrow("invalid frame inset");
  });
});
