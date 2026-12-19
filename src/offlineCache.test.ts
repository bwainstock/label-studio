import { describe, expect, it } from "vitest";
import { findMissingMaterials } from "./offlineCache";
import type { NelkoMaterialCatalog } from "./nelkoMaterialCatalog";

const catalog: NelkoMaterialCatalog = {
  schemaVersion: 1,
  model: "PL70e-BT",
  source: "https://example.com/materials",
  syncedAt: "2026-12-19T00:00:00.000Z",
  count: 1,
  categories: [],
  materials: [
    {
      id: 8925,
      width: 460,
      height: 461,
      file: "8925.png",
      sourceImage: "https://example.com/8925.png",
      bytes: 1234,
      sha256: "a".repeat(64),
    },
  ],
};

describe("offline material selection", () => {
  it("reuses only the current SHA-versioned material URL", () => {
    const current =
      "https://labels.example/nelko-materials/8925.png?v=aaaaaaaaaaaa";

    expect(
      findMissingMaterials(catalog, new Set([current]), "https://labels.example"),
    ).toEqual([]);
    expect(
      findMissingMaterials(
        catalog,
        new Set(["https://labels.example/nelko-materials/8925.png?v=old"]),
        "https://labels.example",
      ),
    ).toEqual(catalog.materials);
  });
});
