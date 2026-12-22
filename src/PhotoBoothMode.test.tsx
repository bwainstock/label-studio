import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModeChooser } from "./PhotoBoothMode";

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
