import { describe, expect, it } from "vitest";
import { createQuickStartDocument } from "./quickStartTemplates";

describe("quick-start documents", () => {
  it("creates a truly blank label", () => {
    expect(createQuickStartDocument("blank", 400, 600)).toEqual({ layers: [] });
  });

  it("creates an editable shipping label within the document bounds", () => {
    const document = createQuickStartDocument("shipping", 400, 600);

    expect(document.layers).toHaveLength(5);
    expect(document.layers.every((layer) => layer.kind === "text")).toBe(true);
    expect(document.layers.map((layer) => layer.kind === "text" && layer.text)).toEqual([
      "SHIP TO",
      "Recipient name",
      "Street address",
      "City, State ZIP",
      "FROM: Your name · City, State",
    ]);
    expect(document.layers.every((layer) => layer.x >= 0 && layer.y >= 0)).toBe(true);
    expect(document.layers.every((layer) => layer.x < 400 && layer.y < 600)).toBe(true);
  });

  it("centers a square QR code and adds an editable caption", () => {
    const document = createQuickStartDocument("qr", 400, 600);
    const [qr, caption] = document.layers;

    expect(qr).toMatchObject({
      kind: "qr",
      value: "https://printer.b4rry.net",
    });
    expect(qr.kind === "qr" && qr.width).toBeCloseTo(232);
    expect(qr.kind === "qr" && qr.height).toBeCloseTo(232);
    expect(qr.x).toBeCloseTo(84);
    expect(caption).toMatchObject({ kind: "text", text: "Scan me" });
  });
});
