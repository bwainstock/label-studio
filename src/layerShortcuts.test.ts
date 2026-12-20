import { describe, expect, it } from "vitest";
import { layerShortcutFor } from "./layerShortcuts";

const key = (
  code: string,
  options: Partial<Parameters<typeof layerShortcutFor>[0]> = {},
) => ({
  altKey: false,
  code,
  ctrlKey: false,
  key: "",
  metaKey: false,
  repeat: false,
  shiftKey: false,
  ...options,
});

describe("layer shortcuts", () => {
  it("maps primary layer commands on Meta or Control", () => {
    expect(layerShortcutFor(key("KeyD", { metaKey: true }))).toBe("duplicate");
    expect(layerShortcutFor(key("BracketRight", { ctrlKey: true }))).toBe(
      "forward",
    );
    expect(layerShortcutFor(key("BracketLeft", { metaKey: true }))).toBe(
      "backward",
    );
    expect(
      layerShortcutFor(key("KeyL", { metaKey: true, shiftKey: true })),
    ).toBe("toggle-lock");
  });

  it("maps centering and deletion without stealing modified keys", () => {
    expect(layerShortcutFor(key("KeyH", { altKey: true }))).toBe(
      "center-horizontal",
    );
    expect(layerShortcutFor(key("KeyV", { altKey: true }))).toBe(
      "center-vertical",
    );
    expect(layerShortcutFor(key("Backspace", { key: "Backspace" }))).toBe(
      "delete",
    );
    expect(
      layerShortcutFor(key("Backspace", { key: "Backspace", metaKey: true })),
    ).toBeNull();
  });
});
