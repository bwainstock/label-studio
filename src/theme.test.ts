import { describe, expect, it } from "vitest";
import {
  readStoredTheme,
  storeTheme,
  THEME_STORAGE_KEY,
} from "./theme";

describe("editor theme preference", () => {
  it("uses the original theme when no preference exists", () => {
    expect(readStoredTheme({ getItem: () => null })).toBe("original");
  });

  it("restores a recognized theme", () => {
    expect(readStoredTheme({ getItem: () => "pet-park" })).toBe("pet-park");
  });

  it("ignores an unknown stored value", () => {
    expect(readStoredTheme({ getItem: () => "future-theme" })).toBe("original");
  });

  it("stores the selected theme under the stable preference key", () => {
    let storedKey = "";
    let storedValue = "";

    storeTheme(
      {
        setItem(key, value) {
          storedKey = key;
          storedValue = value;
        },
      },
      "cyber-diary",
    );

    expect(storedKey).toBe(THEME_STORAGE_KEY);
    expect(storedValue).toBe("cyber-diary");
  });
});
