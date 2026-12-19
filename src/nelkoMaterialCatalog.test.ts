import { afterEach, describe, expect, it } from "vitest";
import {
  getNelkoMaterial,
  nelkoMaterialSource,
  nelkoStickerId,
  parseNelkoMaterialCatalog,
  registerNelkoMaterialCatalog,
  resetNelkoMaterialCatalogForTests,
} from "./nelkoMaterialCatalog";

const catalog = {
  schemaVersion: 1,
  model: "PL70e-BT",
  source: "https://example.com/materials",
  syncedAt: "2026-12-19T00:00:00.000Z",
  count: 1,
  categories: [
    {
      id: 1009,
      name: "Geometric shapes",
      groupId: 921,
      groupName: "Basic Materials",
      materialIds: [8925],
    },
  ],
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

afterEach(resetNelkoMaterialCatalogForTests);

describe("Nelko material catalog", () => {
  it("registers local material sources by stable sticker id", () => {
    const parsed = parseNelkoMaterialCatalog(catalog);
    registerNelkoMaterialCatalog(parsed);

    const material = getNelkoMaterial(nelkoStickerId(8925));
    expect(material?.width).toBe(460);
    expect(material && nelkoMaterialSource(material)).toBe(
      "/nelko-materials/8925.png?v=aaaaaaaaaaaa",
    );
  });

  it("rejects categories that reference missing materials", () => {
    expect(() =>
      parseNelkoMaterialCatalog({
        ...catalog,
        categories: [{ ...catalog.categories[0], materialIds: [9999] }],
      }),
    ).toThrow("references unknown material");
  });
});
