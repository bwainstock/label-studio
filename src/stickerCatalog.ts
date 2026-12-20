import {
  getStickerPackAsset,
  stickerPackAssetSource,
} from "./stickerPackCatalog";

export interface StickerInfo {
  id: string;
  name: string;
  imageSource: string;
  naturalWidth: number;
  naturalHeight: number;
  frameInset?: number;
}

export function getSticker(id: string): StickerInfo | undefined {
  const asset = getStickerPackAsset(id);
  if (!asset) return undefined;
  return {
    id,
    name: asset.name,
    imageSource: stickerPackAssetSource(asset),
    naturalWidth: asset.width,
    naturalHeight: asset.height,
    ...(asset.frame ? { frameInset: asset.frame.inset } : {}),
  };
}

export function stickerImageSource(id: string): string {
  return getSticker(id)?.imageSource ?? "";
}
