import { describe, expect, it } from "vitest";
import {
  findMissingStickerAssets,
} from "./offlineCache";
import type { StickerPackAsset } from "./stickerPackCatalog";

describe("offline sticker selection", () => {
  it("reuses only the current SHA-versioned sticker pack URL", () => {
    const asset: StickerPackAsset = {
      id: "alex",
      packId: "open-peeps",
      categoryId: "standing",
      name: "Alex",
      width: 512,
      height: 768,
      file: "open-peeps/standing/alex.svg",
      bytes: 1234,
      sha256: "b".repeat(64),
    };
    const current =
      "https://labels.example/sticker-packs/open-peeps/standing/alex.svg?v=bbbbbbbbbbbb";

    expect(
      findMissingStickerAssets(
        [asset],
        new Set([current]),
        "https://labels.example",
      ),
    ).toEqual([]);
    expect(
      findMissingStickerAssets(
        [asset],
        new Set([
          "https://labels.example/sticker-packs/open-peeps/standing/alex.svg?v=old",
        ]),
        "https://labels.example",
      ),
    ).toEqual([asset]);
  });
});
