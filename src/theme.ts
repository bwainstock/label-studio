export const THEME_STORAGE_KEY = "nelko-label-studio-theme";

export const THEMES = [
  {
    id: "original",
    name: "Original",
    description: "The current workshop interface.",
  },
  {
    id: "rainbow-quilt",
    name: "Rainbow Quilt",
    description: "A candy-colored late-90s quilting-club homepage.",
  },
  {
    id: "pet-park",
    name: "Pet Park",
    description: "A bright early-2000s virtual-pet game portal.",
  },
  {
    id: "cyber-diary",
    name: "Cyber Diary",
    description: "A pastel Y2K desktop built from app windows.",
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

type ThemeReader = Pick<Storage, "getItem">;
type ThemeWriter = Pick<Storage, "setItem">;

export function isThemeId(value: string | null): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function readStoredTheme(storage: ThemeReader): ThemeId {
  const storedTheme = storage.getItem(THEME_STORAGE_KEY);
  return isThemeId(storedTheme) ? storedTheme : "original";
}

export function storeTheme(storage: ThemeWriter, theme: ThemeId): void {
  storage.setItem(THEME_STORAGE_KEY, theme);
}
