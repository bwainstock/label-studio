import type { GraffitiGesture } from "./graffiti";

export interface BaseLayer {
  id: string;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  locked: boolean;
  hidden: boolean;
}

export interface PhotoLayer extends BaseLayer {
  kind: "photo";
  src: string;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

export interface TextLayer extends BaseLayer {
  kind: "text";
  text: string;
  fontSize: number;
}

export interface QrLayer extends BaseLayer {
  kind: "qr";
  value: string;
  width: number;
  height: number;
}

export interface StickerLayer extends BaseLayer {
  kind: "sticker";
  stickerId: string;
  width: number;
  height: number;
}

export interface GraffitiLayer extends BaseLayer {
  kind: "graffiti";
  gestures: GraffitiGesture[];
}

export type EditorLayer =
  | PhotoLayer
  | TextLayer
  | QrLayer
  | StickerLayer
  | GraffitiLayer;

export interface EditorDocument {
  layers: EditorLayer[];
}

type LayerKind = EditorLayer["kind"];

function baseLayer(id = crypto.randomUUID()): BaseLayer {
  return {
    id,
    x: 24,
    y: 24,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    locked: false,
    hidden: false,
  };
}

export function createTextLayer(text = "New text"): TextLayer {
  return {
    ...baseLayer(),
    kind: "text",
    text,
    fontSize: 28,
  };
}

export function createQrLayer(value = "https://printer.b4rry.net"): QrLayer {
  return {
    ...baseLayer(),
    kind: "qr",
    value,
    width: 128,
    height: 128,
  };
}

export function createStickerLayer(
  stickerId: string,
  naturalSize?: { width: number; height: number },
): StickerLayer {
  const maxSize = 92;
  const aspectRatio =
    naturalSize && naturalSize.width > 0 && naturalSize.height > 0
      ? naturalSize.width / naturalSize.height
      : 1;
  const width = aspectRatio >= 1 ? maxSize : maxSize * aspectRatio;
  const height = aspectRatio >= 1 ? maxSize / aspectRatio : maxSize;

  return {
    ...baseLayer(),
    kind: "sticker",
    stickerId,
    width,
    height,
  };
}

export function createLabelFrameLayer(
  stickerId: string,
  width: number,
  height: number,
): StickerLayer {
  return {
    ...baseLayer(),
    kind: "sticker",
    stickerId,
    x: 0,
    y: 0,
    width,
    height,
  };
}

export function placePhotoInBounds(
  source: Pick<PhotoLayer, "naturalWidth" | "naturalHeight">,
  bounds: { width: number; height: number },
  mode: "fit" | "fill",
): Pick<PhotoLayer, "x" | "y" | "width" | "height"> {
  const scale =
    mode === "fill"
      ? Math.max(
          bounds.width / source.naturalWidth,
          bounds.height / source.naturalHeight,
        )
      : Math.min(
          bounds.width / source.naturalWidth,
          bounds.height / source.naturalHeight,
        );
  const width = source.naturalWidth * scale;
  const height = source.naturalHeight * scale;
  return {
    width,
    height,
    x: (bounds.width - width) / 2,
    y: (bounds.height - height) / 2,
  };
}

export function createGraffitiLayer(): GraffitiLayer {
  return {
    ...baseLayer(),
    kind: "graffiti",
    x: 0,
    y: 0,
    gestures: [],
  };
}

export function createPhotoLayer(
  src: string,
  naturalWidth: number,
  naturalHeight: number,
  geometry: Pick<PhotoLayer, "x" | "y" | "width" | "height">,
): PhotoLayer {
  return {
    ...baseLayer(),
    kind: "photo",
    src,
    naturalWidth,
    naturalHeight,
    ...geometry,
  };
}

export function updateLayer(
  document: EditorDocument,
  id: string,
  patch: Partial<EditorLayer>,
): EditorDocument {
  return {
    layers: document.layers.map((layer) =>
      layer.id === id ? ({ ...layer, ...patch } as EditorLayer) : layer,
    ),
  };
}

export function removeLayer(document: EditorDocument, id: string): EditorDocument {
  return { layers: document.layers.filter((layer) => layer.id !== id) };
}

export function appendGraffitiGesture(
  document: EditorDocument,
  id: string,
  gesture: GraffitiGesture,
): EditorDocument {
  const layer = document.layers.find((candidate) => candidate.id === id);
  if (layer?.kind !== "graffiti" || layer.locked) return document;
  return updateLayer(document, id, {
    gestures: [...layer.gestures, gesture],
  });
}

export function clearGraffitiLayer(
  document: EditorDocument,
  id: string,
): EditorDocument {
  const layer = document.layers.find((candidate) => candidate.id === id);
  if (
    layer?.kind !== "graffiti" ||
    layer.locked ||
    layer.gestures.length === 0
  ) {
    return document;
  }
  return updateLayer(document, id, { gestures: [] });
}

export function duplicateLayer(
  document: EditorDocument,
  id: string,
): { document: EditorDocument; duplicatedId: string | null } {
  const index = document.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return { document, duplicatedId: null };

  const duplicate = {
    ...document.layers[index],
    id: crypto.randomUUID(),
    x: document.layers[index].x + 16,
    y: document.layers[index].y + 16,
    locked: false,
    hidden: false,
  } as EditorLayer;
  const layers = [...document.layers];
  layers.splice(index + 1, 0, duplicate);
  return { document: { layers }, duplicatedId: duplicate.id };
}

export function moveLayer(
  document: EditorDocument,
  id: string,
  direction: "forward" | "backward",
): EditorDocument {
  const index = document.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return document;
  const target = direction === "forward" ? index + 1 : index - 1;
  if (target < 0 || target >= document.layers.length) return document;

  const layers = [...document.layers];
  [layers[index], layers[target]] = [layers[target], layers[index]];
  return { layers };
}

export function layerDisplayName(layer: EditorLayer): string {
  const names: Record<LayerKind, string> = {
    photo: "Photo",
    text: layer.kind === "text" ? layer.text || "Text" : "Text",
    qr: "QR code",
    sticker: "Sticker",
    graffiti: "Graffiti",
  };
  return names[layer.kind];
}
