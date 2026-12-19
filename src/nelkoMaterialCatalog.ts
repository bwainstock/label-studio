export interface NelkoMaterial {
  id: number;
  width: number;
  height: number;
  file: string;
  sourceImage: string;
  bytes: number;
  sha256: string;
}

export interface NelkoMaterialCategory {
  id: number;
  name: string;
  groupId: number;
  groupName: string;
  materialIds: number[];
}

export interface NelkoMaterialCatalog {
  schemaVersion: 1;
  model: string;
  source: string;
  syncedAt: string;
  count: number;
  categories: NelkoMaterialCategory[];
  materials: NelkoMaterial[];
}

const STICKER_PREFIX = "nelko:";
const ASSET_BASE_PATH = "/nelko-materials";

let loadedCatalog: NelkoMaterialCatalog | null = null;
let materialById = new Map<number, NelkoMaterial>();
let catalogPromise: Promise<NelkoMaterialCatalog> | null = null;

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

function integer(value: unknown, label: string): number {
  if (!Number.isInteger(value)) {
    throw new Error(`${label} must be an integer.`);
  }
  return value as number;
}

function integerArray(value: unknown, label: string): number[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value.map((item, index) => integer(item, `${label}[${index}]`));
}

export function parseNelkoMaterialCatalog(value: unknown): NelkoMaterialCatalog {
  const source = record(value, "Nelko material catalog");
  if (source.schemaVersion !== 1) {
    throw new Error("Unsupported Nelko material catalog schema.");
  }

  if (!Array.isArray(source.materials) || !Array.isArray(source.categories)) {
    throw new Error("Nelko material catalog arrays are missing.");
  }

  const materials = source.materials.map((item, index) => {
    const material = record(item, `materials[${index}]`);
    const id = integer(material.id, `materials[${index}].id`);
    const file = string(material.file, `materials[${index}].file`);
    if (file !== `${id}.png` && file !== `${id}.svg`) {
      throw new Error(`Material ${id} has an invalid local filename.`);
    }

    return {
      id,
      width: integer(material.width, `materials[${index}].width`),
      height: integer(material.height, `materials[${index}].height`),
      file,
      sourceImage: string(
        material.sourceImage,
        `materials[${index}].sourceImage`,
      ),
      bytes: integer(material.bytes, `materials[${index}].bytes`),
      sha256: string(material.sha256, `materials[${index}].sha256`),
    };
  });

  const ids = new Set<number>();
  for (const material of materials) {
    if (ids.has(material.id)) {
      throw new Error(`Duplicate Nelko material id ${material.id}.`);
    }
    ids.add(material.id);
  }

  const categories = source.categories.map((item, index) => {
    const category = record(item, `categories[${index}]`);
    const materialIds = integerArray(
      category.materialIds,
      `categories[${index}].materialIds`,
    );
    for (const id of materialIds) {
      if (!ids.has(id)) {
        throw new Error(`Category ${category.id} references unknown material ${id}.`);
      }
    }

    return {
      id: integer(category.id, `categories[${index}].id`),
      name: string(category.name, `categories[${index}].name`),
      groupId: integer(category.groupId, `categories[${index}].groupId`),
      groupName: string(category.groupName, `categories[${index}].groupName`),
      materialIds,
    };
  });

  const count = integer(source.count, "count");
  if (count !== materials.length) {
    throw new Error(
      `Nelko material catalog reports ${count} items but contains ${materials.length}.`,
    );
  }

  return {
    schemaVersion: 1,
    model: string(source.model, "model"),
    source: string(source.source, "source"),
    syncedAt: string(source.syncedAt, "syncedAt"),
    count,
    categories,
    materials,
  };
}

export function registerNelkoMaterialCatalog(
  catalog: NelkoMaterialCatalog,
): NelkoMaterialCatalog {
  loadedCatalog = catalog;
  materialById = new Map(catalog.materials.map((material) => [material.id, material]));
  return catalog;
}

export function loadNelkoMaterialCatalog(): Promise<NelkoMaterialCatalog> {
  if (loadedCatalog) return Promise.resolve(loadedCatalog);
  if (catalogPromise) return catalogPromise;

  catalogPromise = fetch(`${ASSET_BASE_PATH}/catalog.json`)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Could not load the Nelko material catalog (${response.status}).`);
      }
      return registerNelkoMaterialCatalog(
        parseNelkoMaterialCatalog(await response.json()),
      );
    })
    .catch((error) => {
      catalogPromise = null;
      throw error;
    });

  return catalogPromise;
}

export function nelkoStickerId(id: number): string {
  return `${STICKER_PREFIX}${id}`;
}

export function getNelkoMaterial(stickerId: string): NelkoMaterial | undefined {
  if (!stickerId.startsWith(STICKER_PREFIX)) return undefined;
  const id = Number(stickerId.slice(STICKER_PREFIX.length));
  if (!Number.isInteger(id)) return undefined;
  return materialById.get(id);
}

export function nelkoMaterialSource(material: NelkoMaterial): string {
  return `${ASSET_BASE_PATH}/${material.file}?v=${material.sha256.slice(0, 12)}`;
}

export function resetNelkoMaterialCatalogForTests() {
  loadedCatalog = null;
  materialById = new Map();
  catalogPromise = null;
}
