import {
  getNelkoMaterial,
  nelkoMaterialSource,
} from "./nelkoMaterialCatalog";
import {
  getStickerPackAsset,
  stickerPackAssetSource,
} from "./stickerPackCatalog";

export const STICKER_CATEGORIES = [
  { id: "packaging", name: "Packaging" },
  { id: "shapes", name: "Shapes" },
  { id: "contact", name: "Contact" },
  { id: "decorative", name: "Decorative" },
] as const;

export type StickerCategory = (typeof STICKER_CATEGORIES)[number]["id"];

export interface StickerDefinition {
  id: string;
  name: string;
  category: StickerCategory;
  svg: string;
}

export interface StickerInfo {
  id: string;
  name: string;
  imageSource: string;
  naturalWidth: number;
  naturalHeight: number;
}

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

export const STICKERS: StickerDefinition[] = [
  {
    id: "fragile",
    name: "Fragile",
    category: "packaging",
    svg: svg('<path d="M32 12h36l-4 34c-1 10-7 16-14 16s-13-6-14-16zM50 62v22M32 86h36" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>'),
  },
  {
    id: "keep-dry",
    name: "Keep dry",
    category: "packaging",
    svg: svg('<path d="M14 48a36 30 0 0 1 72 0c-10-7-18-7-24 0-8-7-16-7-24 0-7-7-15-7-24 0ZM50 48v30c0 11 15 11 15 0" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  },
  {
    id: "this-side-up",
    name: "This side up",
    category: "packaging",
    svg: svg('<path d="M29 82V25M16 39l13-14 13 14M71 82V25M58 39l13-14 13 14" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  },
  {
    id: "recycle",
    name: "Recycle",
    category: "packaging",
    svg: svg('<path d="m49 14 13 21H50M29 68l-13-1 12-21M73 67l-12 20-12-20M22 62l16 25h23M57 27h17l14 24-8 13" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  },
  {
    id: "star",
    name: "Star",
    category: "shapes",
    svg: svg('<path d="m50 8 12 27 30 3-23 20 7 30-26-16-26 16 7-30L8 38l30-3z" fill="#000"/>'),
  },
  {
    id: "heart",
    name: "Heart",
    category: "shapes",
    svg: svg('<path d="M50 86 13 49C-7 22 31 2 50 27 69 2 107 22 87 49z" fill="#000"/>'),
  },
  {
    id: "arrow",
    name: "Arrow",
    category: "shapes",
    svg: svg('<path d="M8 43h55L48 25l12-10 34 35-34 35-12-10 15-18H8z" fill="#000"/>'),
  },
  {
    id: "speech",
    name: "Speech bubble",
    category: "shapes",
    svg: svg('<path d="M10 15h80v55H47L25 90V70H10z" fill="#fff" stroke="#000" stroke-width="7" stroke-linejoin="round"/>'),
  },
  {
    id: "frame",
    name: "Photo frame",
    category: "shapes",
    svg: svg('<rect x="7" y="7" width="86" height="86" rx="8" fill="none" stroke="#000" stroke-width="8"/>'),
  },
  {
    id: "phone",
    name: "Phone",
    category: "contact",
    svg: svg('<path d="M24 13 39 36 29 47c9 18 15 24 33 33l11-10 23 15-8 12C77 110-10 23 12 9z" fill="#000"/>'),
  },
  {
    id: "mail",
    name: "Email",
    category: "contact",
    svg: svg('<rect x="8" y="20" width="84" height="62" rx="6" fill="none" stroke="#000" stroke-width="7"/><path d="m12 26 38 31 38-31" fill="none" stroke="#000" stroke-width="7" stroke-linejoin="round"/>'),
  },
  {
    id: "location",
    name: "Location",
    category: "contact",
    svg: svg('<path d="M50 94S18 61 18 38a32 32 0 1 1 64 0c0 23-32 56-32 56Z" fill="#000"/><circle cx="50" cy="38" r="12" fill="#fff"/>'),
  },
  {
    id: "link",
    name: "Link",
    category: "contact",
    svg: svg('<path d="M40 63 29 74C9 94-9 66 8 49l16-16c17-17 42-1 31 17M60 37l11-11c20-20 38 8 21 25L76 67c-17 17-42 1-31-17M32 68l36-36" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>'),
  },
  {
    id: "smile",
    name: "Smile",
    category: "decorative",
    svg: svg('<circle cx="50" cy="50" r="42" fill="none" stroke="#000" stroke-width="7"/><circle cx="35" cy="39" r="6" fill="#000"/><circle cx="65" cy="39" r="6" fill="#000"/><path d="M27 58c10 22 36 22 46 0" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>'),
  },
  {
    id: "crown",
    name: "Crown",
    category: "decorative",
    svg: svg('<path d="m10 28 22 20 18-34 18 34 22-20-10 54H20z" fill="#000"/><rect x="20" y="84" width="60" height="9" rx="4" fill="#000"/>'),
  },
  {
    id: "sparkles",
    name: "Sparkles",
    category: "decorative",
    svg: svg('<path d="M48 4c1 24 9 32 32 34-23 2-31 10-32 34-2-24-10-32-33-34 23-2 31-10 33-34ZM79 60c1 12 5 16 17 17-12 1-16 5-17 17-1-12-5-16-17-17 12-1 16-5 17-17ZM18 64c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12Z" fill="#000"/>'),
  },
  {
    id: "confetti",
    name: "Confetti",
    category: "decorative",
    svg: svg('<path d="m13 19 13 8M46 8v17M78 14l-9 14M91 46l-17 3M17 56 3 65M41 74l-7 17M69 70l12 15M91 82l-15-4" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>'),
  },
];

const stickersById = new Map(STICKERS.map((sticker) => [sticker.id, sticker]));

export function getSticker(id: string): StickerInfo | undefined {
  const definition = stickersById.get(id);
  if (definition) {
    return {
      id,
      name: definition.name,
      imageSource: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        definition.svg,
      )}`,
      naturalWidth: 100,
      naturalHeight: 100,
    };
  }

  const packAsset = getStickerPackAsset(id);
  if (packAsset) {
    return {
      id,
      name: packAsset.name,
      imageSource: stickerPackAssetSource(packAsset),
      naturalWidth: packAsset.width,
      naturalHeight: packAsset.height,
    };
  }

  const material = getNelkoMaterial(id);
  if (!material) return undefined;
  return {
    id,
    name: `Nelko material #${material.id}`,
    imageSource: nelkoMaterialSource(material),
    naturalWidth: material.width,
    naturalHeight: material.height,
  };
}

export function stickerImageSource(id: string): string {
  return getSticker(id)?.imageSource ?? "";
}
