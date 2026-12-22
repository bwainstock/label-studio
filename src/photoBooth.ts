import {
  createLabelFrameLayer,
  createStickerLayer,
  type EditorDocument,
  type StickerLayer,
} from "./editorModel";
import { getSticker } from "./stickerCatalog";
import {
  STICKER_PACK_CATALOG,
  stickerPackStickerId,
  type StickerPackAsset,
} from "./stickerPackCatalog";

export type PhotoBoothStep = "camera" | "frame" | "stickers" | "print";

export const PHOTO_BOOTH_PRESET_ID = "4x3";

const CURATED_STICKER_IDS = new Set([
  "nature-nature-1",
  "nature-nature-2",
  "nature-nature-6",
  "nature-nature-9",
  "nature-nature-13",
  "nature-nature-18",
  "life-life-1",
  "life-life-3",
  "life-life-7",
  "life-life-12",
  "life-life-15",
  "life-life-19",
  "shapes-shape-2",
  "shapes-shape-5",
  "shapes-shape-9",
  "shapes-shape-12",
  "shapes-shape-16",
  "shapes-shape-20",
]);

export const PHOTO_BOOTH_FRAME_ASSETS = STICKER_PACK_CATALOG.assets.filter(
  (asset) => asset.packId === "game-boy-camera-frames" && asset.frame,
);

export const PHOTO_BOOTH_STICKER_ASSETS = STICKER_PACK_CATALOG.assets.filter(
  (asset) =>
    asset.packId === "open-stickers" && CURATED_STICKER_IDS.has(asset.id),
);

export function isFrameSticker(layer: StickerLayer): boolean {
  return Boolean(getSticker(layer.stickerId)?.frameInset);
}
export function replacePhotoBoothFrame(
  document: EditorDocument,
  stickerId: string | null,
  width: number,
  height: number,
): EditorDocument {
  const layers = document.layers.filter(
    (layer) => layer.kind !== "sticker" || !isFrameSticker(layer),
  );
  if (!stickerId) return { layers };

  const frame = createLabelFrameLayer(stickerId, width, height);
  frame.locked = true;
  return { layers: [...layers, frame] };
}

const STICKER_POSITIONS = [
  { x: 0.15, y: 0.16, rotation: -10 },
  { x: 0.62, y: 0.18, rotation: 9 },
  { x: 0.2, y: 0.62, rotation: 7 },
  { x: 0.66, y: 0.6, rotation: -8 },
];

export function createPhotoBoothSticker(
  asset: StickerPackAsset,
  index: number,
  width: number,
  height: number,
): StickerLayer {
  const layer = createStickerLayer(stickerPackStickerId(asset), {
    width: asset.width,
    height: asset.height,
  });
  const position = STICKER_POSITIONS[index % STICKER_POSITIONS.length];
  layer.x = Math.max(0, width * position.x - layer.width / 2);
  layer.y = Math.max(0, height * position.y - layer.height / 2);
  layer.rotation = position.rotation;
  return layer;
}

export function selectedPhotoBoothFrameId(
  document: EditorDocument,
): string | null {
  const frame = document.layers.find(
    (layer): layer is StickerLayer =>
      layer.kind === "sticker" && isFrameSticker(layer),
  );
  return frame?.stickerId ?? null;
}
