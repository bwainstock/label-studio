import catalogData from "./stickerPacks.json";

export interface StickerPackCategory {
  id: string;
  name: string;
}

export interface StickerPack {
  id: string;
  name: string;
  creator: string;
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
  categories: StickerPackCategory[];
}

export interface StickerPackAsset {
  id: string;
  packId: string;
  categoryId: string;
  name: string;
  width: number;
  height: number;
  file: string;
  bytes: number;
  sha256: string;
  frame?: {
    inset: number;
  };
}

export interface StickerPackCatalog {
  schemaVersion: 1;
  packs: StickerPack[];
  assets: StickerPackAsset[];
}

const STICKER_PREFIX = "pack:";
const ASSET_BASE_PATH = "/sticker-packs";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE_PATTERN = /^[a-z0-9-]+\/[a-z0-9/_-]+\.(?:png|svg)$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function string(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
}

function slug(value: unknown, label: string): string {
  const parsed = string(value, label);
  if (!SLUG_PATTERN.test(parsed)) {
    throw new Error(`${label} must be a lowercase slug.`);
  }
  return parsed;
}

function positiveNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

function nonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }
  return value as number;
}

export function parseStickerPackCatalog(value: unknown): StickerPackCatalog {
  const source = record(value, "Sticker pack catalog");
  if (source.schemaVersion !== 1) {
    throw new Error("Unsupported sticker pack catalog schema.");
  }
  if (!Array.isArray(source.packs) || !Array.isArray(source.assets)) {
    throw new Error("Sticker pack catalog arrays are missing.");
  }

  const packs = source.packs.map((item, packIndex) => {
    const pack = record(item, `packs[${packIndex}]`);
    const id = slug(pack.id, `packs[${packIndex}].id`);
    if (!Array.isArray(pack.categories) || pack.categories.length === 0) {
      throw new Error(`packs[${packIndex}].categories must not be empty.`);
    }

    const categories = pack.categories.map((item, categoryIndex) => {
      const category = record(
        item,
        `packs[${packIndex}].categories[${categoryIndex}]`,
      );
      return {
        id: slug(
          category.id,
          `packs[${packIndex}].categories[${categoryIndex}].id`,
        ),
        name: string(
          category.name,
          `packs[${packIndex}].categories[${categoryIndex}].name`,
        ),
      };
    });

    if (new Set(categories.map((category) => category.id)).size !== categories.length) {
      throw new Error(`Pack ${id} has duplicate category ids.`);
    }

    return {
      id,
      name: string(pack.name, `packs[${packIndex}].name`),
      creator: string(pack.creator, `packs[${packIndex}].creator`),
      sourceUrl: string(pack.sourceUrl, `packs[${packIndex}].sourceUrl`),
      licenseName: string(pack.licenseName, `packs[${packIndex}].licenseName`),
      licenseUrl: string(pack.licenseUrl, `packs[${packIndex}].licenseUrl`),
      categories,
    };
  });

  if (new Set(packs.map((pack) => pack.id)).size !== packs.length) {
    throw new Error("Sticker pack ids must be unique.");
  }

  const packsById = new Map(packs.map((pack) => [pack.id, pack]));
  const assets: StickerPackAsset[] = source.assets.map((item, assetIndex) => {
    const asset = record(item, `assets[${assetIndex}]`);
    const packId = slug(asset.packId, `assets[${assetIndex}].packId`);
    const pack = packsById.get(packId);
    if (!pack) {
      throw new Error(`Asset ${asset.id} references unknown pack ${packId}.`);
    }

    const categoryId = slug(
      asset.categoryId,
      `assets[${assetIndex}].categoryId`,
    );
    if (!pack.categories.some((category) => category.id === categoryId)) {
      throw new Error(
        `Asset ${asset.id} references unknown category ${packId}/${categoryId}.`,
      );
    }

    const file = string(asset.file, `assets[${assetIndex}].file`);
    if (!FILE_PATTERN.test(file) || !file.startsWith(`${packId}/`)) {
      throw new Error(`Asset ${asset.id} has an invalid local filename.`);
    }

    const sha256 = string(asset.sha256, `assets[${assetIndex}].sha256`);
    if (!SHA256_PATTERN.test(sha256)) {
      throw new Error(`Asset ${asset.id} has an invalid SHA-256.`);
    }

    const width = positiveNumber(asset.width, `assets[${assetIndex}].width`);
    const height = positiveNumber(asset.height, `assets[${assetIndex}].height`);
    let frame: StickerPackAsset["frame"];
    if (asset.frame !== undefined) {
      const frameSource = record(asset.frame, `assets[${assetIndex}].frame`);
      const inset = positiveNumber(
        frameSource.inset,
        `assets[${assetIndex}].frame.inset`,
      );
      if (inset * 2 >= width || inset * 2 >= height) {
        throw new Error(`Asset ${asset.id} has an invalid frame inset.`);
      }
      frame = { inset };
    }

    return {
      id: slug(asset.id, `assets[${assetIndex}].id`),
      packId,
      categoryId,
      name: string(asset.name, `assets[${assetIndex}].name`),
      width,
      height,
      file,
      bytes: nonNegativeInteger(asset.bytes, `assets[${assetIndex}].bytes`),
      sha256,
      ...(frame ? { frame } : {}),
    };
  });

  const stickerIds = assets.map(stickerPackStickerId);
  if (new Set(stickerIds).size !== stickerIds.length) {
    throw new Error("Sticker pack asset ids must be unique within each pack.");
  }

  return { schemaVersion: 1, packs, assets };
}

export const STICKER_PACK_CATALOG = parseStickerPackCatalog(catalogData);

const assetsByStickerId = new Map(
  STICKER_PACK_CATALOG.assets.map((asset) => [
    stickerPackStickerId(asset),
    asset,
  ]),
);

export function stickerPackStickerId(asset: StickerPackAsset): string {
  return `${STICKER_PREFIX}${asset.packId}:${asset.id}`;
}

export function getStickerPackAsset(
  stickerId: string,
): StickerPackAsset | undefined {
  return assetsByStickerId.get(stickerId);
}

export function stickerPackAssetSource(asset: StickerPackAsset): string {
  return `${ASSET_BASE_PATH}/${asset.file}?v=${asset.sha256.slice(0, 12)}`;
}
