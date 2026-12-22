import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ModeChooser,
  PhotoBoothPaperControls,
  PhotoBoothPrintProgress,
} from "./PhotoBoothMode";

describe("start mode chooser", () => {
  it("offers the full editor and the child-focused photo booth", () => {
    const markup = renderToStaticMarkup(
      createElement(ModeChooser, {
        onChooseEditor: () => undefined,
        onChoosePhotoBooth: () => undefined,
        offlineLabel: "Ready offline",
        offlinePhase: "ready",
      }),
    );

    expect(markup).toContain("What do you want to make?");
    expect(markup).toContain("Label Studio");
    expect(markup).toContain("Photo Booth");
    expect(markup).toContain("Photos stay on this device.");
    expect(markup).toContain("Ready offline");
  });
});

describe("photo booth paper controls", () => {
  it("offers standard sizes and both label orientations", () => {
    const markup = renderToStaticMarkup(
      createElement(PhotoBoothPaperControls, {
        presetId: "4x6",
        orientation: "portrait",
        followsDeviceOrientation: true,
        onPresetChange: () => undefined,
        onOrientationChange: () => undefined,
      }),
    );

    expect(markup).toContain('name="photo-booth-label-size"');
    expect(markup).toContain("Shipping");
    expect(markup).toContain("Portrait");
    expect(markup).toContain("Landscape");
    expect(markup).toContain("Follows this iPad when it rotates.");
    expect(markup).toContain('aria-pressed="true"');
  });
});

describe("photo booth print progress", () => {
  it("shows the percentage sent to the printer", () => {
    const markup = renderToStaticMarkup(
      createElement(PhotoBoothPrintProgress, {
        progress: 42,
      }),
    );

    expect(markup).toContain('role="progressbar"');
    expect(markup).toContain('aria-valuenow="42"');
    expect(markup).toContain("42%");
    expect(markup).toContain("Sending");
  });
});
