import {
  createStickerLayer,
  createTextLayer,
  EditorDocument,
  EditorLayer,
  PhotoLayer,
} from "./editorModel";
import { Orientation } from "./labelPresets";

const EDITOR_PIXELS_PER_MM = 4;

export interface EditorTemplate {
  id: string;
  name: string;
  description: string;
  presetId: "4x6";
  orientation: Orientation;
  build: (current: EditorDocument) => EditorDocument;
}

function fitPhoto(
  photo: PhotoLayer,
  stageWidth: number,
  stageHeight: number,
  margin: number,
): PhotoLayer {
  const availableWidth = stageWidth - margin * 2;
  const availableHeight = stageHeight - margin * 2;
  const scale = Math.max(
    availableWidth / photo.naturalWidth,
    availableHeight / photo.naturalHeight,
  );
  const width = photo.naturalWidth * scale;
  const height = photo.naturalHeight * scale;
  return {
    ...photo,
    x: (stageWidth - width) / 2,
    y: (stageHeight - height) / 2,
    width,
    height,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    locked: false,
    hidden: false,
  };
}

function text(
  value: string,
  x: number,
  y: number,
  fontSize: number,
  rotation = 0,
) {
  return { ...createTextLayer(value), x, y, fontSize, rotation };
}

function sticker(id: string, x: number, y: number, size: number, rotation = 0) {
  return {
    ...createStickerLayer(id),
    x,
    y,
    width: size,
    height: size,
    rotation,
  };
}

function buildTemplate(
  current: EditorDocument,
  widthMm: number,
  heightMm: number,
  margin: number,
  overlays: EditorLayer[],
): EditorDocument {
  const stageWidth = widthMm * EDITOR_PIXELS_PER_MM;
  const stageHeight = heightMm * EDITOR_PIXELS_PER_MM;
  const photo = current.layers.find((layer): layer is PhotoLayer => layer.kind === "photo");
  return {
    layers: [
      ...(photo ? [fitPhoto(photo, stageWidth, stageHeight, margin)] : []),
      ...overlays,
    ],
  };
}

const portraitWidth = 101.6 * EDITOR_PIXELS_PER_MM;
const portraitHeight = 152.4 * EDITOR_PIXELS_PER_MM;
const landscapeWidth = 152.4 * EDITOR_PIXELS_PER_MM;
const landscapeHeight = 101.6 * EDITOR_PIXELS_PER_MM;

export const EDITOR_TEMPLATES: EditorTemplate[] = [
  {
    id: "classic-booth",
    name: "Classic booth",
    description: "Framed portrait with a playful caption.",
    presetId: "4x6",
    orientation: "portrait",
    build: (current) =>
      buildTemplate(current, 101.6, 152.4, 28, [
        {
          ...sticker("frame", 22, 38, portraitWidth - 44),
          height: portraitHeight - 108,
        },
        text("GOOD TIMES", 62, portraitHeight - 58, 34),
        sticker("star", 18, 12, 42, -12),
        sticker("sparkles", portraitWidth - 68, 10, 48, 10),
      ]),
  },
  {
    id: "party-pop",
    name: "Party pop",
    description: "Full-width celebration photo with confetti.",
    presetId: "4x6",
    orientation: "landscape",
    build: (current) =>
      buildTemplate(current, 152.4, 101.6, 0, [
        text("BEST DAY EVER", 34, 28, 34, -2),
        sticker("confetti", 10, landscapeHeight - 86, 72, -8),
        sticker("crown", landscapeWidth - 92, 12, 72, 10),
        sticker("star", landscapeWidth - 72, landscapeHeight - 76, 52, 14),
      ]),
  },
  {
    id: "say-cheese",
    name: "Say cheese",
    description: "Photo-booth speech bubble and smile.",
    presetId: "4x6",
    orientation: "landscape",
    build: (current) =>
      buildTemplate(current, 152.4, 101.6, 8, [
        {
          ...sticker("speech", 22, 18, 198),
          height: 104,
        },
        text("SAY CHEESE!", 48, 45, 28),
        sticker("smile", landscapeWidth - 92, landscapeHeight - 92, 72, 8),
        sticker("sparkles", 18, landscapeHeight - 84, 62, -10),
      ]),
  },
  {
    id: "love-snapshot",
    name: "Love snapshot",
    description: "Portrait keepsake with hearts and a title.",
    presetId: "4x6",
    orientation: "portrait",
    build: (current) =>
      buildTemplate(current, 101.6, 152.4, 20, [
        text("LOVE THIS", 84, portraitHeight - 52, 32),
        sticker("heart", 18, 18, 54, -10),
        sticker("heart", portraitWidth - 72, 34, 42, 12),
        sticker("sparkles", portraitWidth - 78, portraitHeight - 94, 58, 8),
      ]),
  },
];
