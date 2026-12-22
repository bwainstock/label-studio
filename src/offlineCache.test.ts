import { describe, expect, it } from "vitest";
import {
  findMissingStickerAssets,
  requestPersistentStorage,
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

  describe("persistent storage request", () => {
    it("uses an existing persistent grant without requesting it again", async () => {
      let requested = false;
      const storage = {
        persisted: async () => true,
        persist: async () => {
          requested = true;
          return true;
        },
      };

      await expect(requestPersistentStorage(storage, 20)).resolves.toBe(true);
      expect(requested).toBe(false);
    });

    it("continues without persistence when the browser never answers", async () => {
      const storage = {
        persisted: () => new Promise<boolean>(() => undefined),
        persist: async () => true,
      };

      await expect(requestPersistentStorage(storage, 1)).resolves.toBe(false);
    });
  });
});
