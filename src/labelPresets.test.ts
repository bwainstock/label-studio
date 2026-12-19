import { describe, expect, it } from "vitest";
import {
  getDesignDimensions,
  LABEL_PRESETS,
  shouldRotateForPrint,
} from "./labelPresets";

describe("label orientation", () => {
  it("rotates a landscape 4x6 design into the fixed 4x6 media feed", () => {
    const media = LABEL_PRESETS.find((preset) => preset.id === "4x6")!;
    const design = getDesignDimensions(media, "landscape");

    expect(design).toEqual({ widthMm: 152.4, heightMm: 101.6 });
    expect(shouldRotateForPrint(design, media)).toBe(true);
    expect(media.widthMm).toBe(101.6);
    expect(media.heightMm).toBe(152.4);
  });

  it("does not rotate a portrait 4x6 design", () => {
    const media = LABEL_PRESETS.find((preset) => preset.id === "4x6")!;
    const design = getDesignDimensions(media, "portrait");

    expect(design).toEqual({ widthMm: 101.6, heightMm: 152.4 });
    expect(shouldRotateForPrint(design, media)).toBe(false);
  });

  it("rotates portrait artwork on physically landscape media", () => {
    const media = LABEL_PRESETS.find((preset) => preset.id === "4x3")!;
    const design = getDesignDimensions(media, "portrait");

    expect(design).toEqual({ widthMm: 76.2, heightMm: 101.6 });
    expect(shouldRotateForPrint(design, media)).toBe(true);
  });
});
