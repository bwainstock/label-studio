import { createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const MODEL = "PL70e-BT";
const FREE_CATEGORY_ID = 9999;
const PAGE_SIZE = 500;
const API_DELAY_MS = 150;
const DOWNLOAD_CONCURRENCY = 12;
const API_BASE_URL = "https://app.nelko.net";
const MATERIAL_API_URL = `${API_BASE_URL}/api/materialVip/materialList`;
const TYPE_API_URL = `${API_BASE_URL}/api/materialVip/typeList`;
const OUTPUT_DIRECTORY = fileURLToPath(
  new URL("../public/nelko-materials/", import.meta.url),
);
const CATALOG_PATH = path.join(OUTPUT_DIRECTORY, "catalog.json");
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

let lastApiRequestAt = 0;

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function requestJson(url, init, label, throttle = false) {
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (throttle) {
      const wait = Math.max(0, lastApiRequestAt + API_DELAY_MS - Date.now());
      if (wait > 0) await sleep(wait);
      lastApiRequestAt = Date.now();
    }

    try {
      const response = await fetch(url, {
        ...init,
        headers: {
          Accept: "application/json",
          "User-Agent": "NelkoLabelStudioAssetSync/1.0",
          ...init?.headers,
        },
      });
      if (!response.ok) {
        throw new Error(`${label} returned HTTP ${response.status}`);
      }

      const payload = await response.json();
      if (payload.ret !== 200) {
        throw new Error(`${label} failed: ${payload.msg ?? "unknown API error"}`);
      }
      return payload.data;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(500 * 2 ** (attempt - 1));
    }
  }

  throw lastError;
}

async function fetchCategories() {
  const url = new URL(TYPE_API_URL);
  url.searchParams.set("model", MODEL);
  return requestJson(url, undefined, "Material category request", true);
}

async function fetchMaterialPage(typeId, pageNo) {
  return requestJson(
    MATERIAL_API_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        pageNo,
        pageSize: PAGE_SIZE,
        svgStatus: 1,
        typeId,
      }),
    },
    `Material request for category ${typeId}, page ${pageNo}`,
    true,
  );
}

async function fetchMaterials(typeId) {
  const firstPage = await fetchMaterialPage(typeId, 1);
  const rows = [...firstPage.rows];

  for (let pageNo = 2; pageNo <= firstPage.pageCount; pageNo += 1) {
    const page = await fetchMaterialPage(typeId, pageNo);
    rows.push(...page.rows);
  }

  if (rows.length !== firstPage.total) {
    throw new Error(
      `Category ${typeId} returned ${rows.length} materials but reported ${firstPage.total}`,
    );
  }

  return rows;
}

function flattenLeafCategories(categories) {
  const leaves = [];

  function visit(category, group) {
    const children = category.children ?? [];
    if (children.length === 0) {
      if (category.id !== FREE_CATEGORY_ID) {
        leaves.push({
          id: category.id,
          name: category.name.trim(),
          groupId: group.id,
          groupName: group.name.trim(),
        });
      }
      return;
    }

    for (const child of children) visit(child, group);
  }

  for (const category of categories) visit(category, category);
  return leaves;
}

async function readPreviousCatalog() {
  try {
    return JSON.parse(await readFile(CATALOG_PATH, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

async function readReusableAsset(material, previousById) {
  const previous = previousById.get(material.id);
  if (
    !previous ||
    previous.sourceImage !== material.sourceImage ||
    previous.file !== material.file
  ) {
    return null;
  }

  const destination = path.join(OUTPUT_DIRECTORY, material.file);
  try {
    const file = await readFile(destination);
    if (file.length !== previous.bytes || sha256(file) !== previous.sha256) {
      return null;
    }
    return { bytes: file.length, sha256: previous.sha256 };
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function downloadMaterial(material, previousById) {
  const reusable = await readReusableAsset(material, previousById);
  if (reusable) return reusable;

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(material.sourceImage, {
        headers: { "User-Agent": "NelkoLabelStudioAssetSync/1.0" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const file = Buffer.from(await response.arrayBuffer());
      if (material.format === "png") {
        if (!file.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
          throw new Error("response was not a PNG");
        }
      } else {
        const opening = file.subarray(0, 512).toString("utf8").trimStart();
        if (!opening.startsWith("<svg") && !opening.startsWith("<?xml")) {
          throw new Error("response was not an SVG");
        }
      }

      const destination = path.join(OUTPUT_DIRECTORY, material.file);
      const temporary = path.join(OUTPUT_DIRECTORY, `.${material.file}.tmp`);
      await writeFile(temporary, file);
      await rename(temporary, destination);
      return { bytes: file.length, sha256: sha256(file) };
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(500 * 2 ** (attempt - 1));
    }
  }

  throw new Error(`Failed to download material ${material.id}: ${lastError.message}`);
}

async function mapConcurrent(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await callback(items[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

async function removeStaleAssets(materialFiles) {
  const entries = await readdir(OUTPUT_DIRECTORY);
  for (const entry of entries) {
    if (/^\d+\.(?:png|svg)$/.test(entry) && !materialFiles.has(entry)) {
      await unlink(path.join(OUTPUT_DIRECTORY, entry));
    }
  }
}

async function main() {
  await mkdir(OUTPUT_DIRECTORY, { recursive: true });

  const [categoryTree, freeMaterials, previousCatalog] = await Promise.all([
    fetchCategories(),
    fetchMaterials(FREE_CATEGORY_ID),
    readPreviousCatalog(),
  ]);
  const materialIds = new Set();
  for (const material of freeMaterials) {
    if (materialIds.has(material.id)) {
      throw new Error(`Duplicate material id ${material.id}`);
    }
    if (material.isVip !== 0) {
      throw new Error(`Free catalog unexpectedly included VIP material ${material.id}`);
    }
    const sourceImage = material.image || material.svgImage;
    if (!sourceImage) {
      throw new Error(`Material ${material.id} has no image URL`);
    }
    material.sourceImage = sourceImage;
    material.format = material.image ? "png" : "svg";
    material.file = `${material.id}.${material.format}`;
    materialIds.add(material.id);
  }

  const categoryDefinitions = flattenLeafCategories(categoryTree);
  const categories = [];
  for (const [index, category] of categoryDefinitions.entries()) {
    const categoryMaterials = await fetchMaterials(category.id);
    const categoryMaterialIds = categoryMaterials
      .map((material) => material.id)
      .filter((id) => materialIds.has(id));

    if (categoryMaterialIds.length > 0) {
      categories.push({ ...category, materialIds: categoryMaterialIds });
    }

    if ((index + 1) % 10 === 0 || index + 1 === categoryDefinitions.length) {
      console.log(
        `Indexed ${index + 1}/${categoryDefinitions.length} material categories`,
      );
    }
  }

  const categorizedIds = new Set(
    categories.flatMap((category) => category.materialIds),
  );
  const uncategorizedIds = freeMaterials
    .map((material) => material.id)
    .filter((id) => !categorizedIds.has(id));
  if (uncategorizedIds.length > 0) {
    categories.push({
      id: 0,
      name: "Other",
      groupId: 0,
      groupName: "Other",
      materialIds: uncategorizedIds,
    });
  }

  const previousById = new Map(
    (previousCatalog?.materials ?? []).map((material) => [material.id, material]),
  );
  const downloadMetadata = await mapConcurrent(
    freeMaterials,
    DOWNLOAD_CONCURRENCY,
    async (material, index) => {
      const metadata = await downloadMaterial(material, previousById);
      if ((index + 1) % 100 === 0 || index + 1 === freeMaterials.length) {
        console.log(`Prepared ${index + 1}/${freeMaterials.length} material images`);
      }
      return metadata;
    },
  );

  const materials = freeMaterials.map((material, index) => ({
    id: material.id,
    width: material.width,
    height: material.height,
    style: material.style,
    density: material.density,
    file: material.file,
    sourceImage: material.sourceImage,
    ...downloadMetadata[index],
  }));

  await removeStaleAssets(new Set(materials.map((material) => material.file)));

  const catalog = {
    schemaVersion: 1,
    model: MODEL,
    source: MATERIAL_API_URL,
    syncedAt: new Date().toISOString(),
    count: materials.length,
    categories,
    materials,
  };
  await writeFile(CATALOG_PATH, `${JSON.stringify(catalog)}\n`);

  const totalBytes = materials.reduce((sum, material) => sum + material.bytes, 0);
  console.log(
    `Synced ${materials.length} materials in ${categories.length} categories ` +
      `(${(totalBytes / 1024 / 1024).toFixed(1)} MiB)`,
  );
}

await main();
