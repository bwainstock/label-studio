import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ASSET_DIRECTORY = fileURLToPath(
  new URL("../public/sticker-packs/", import.meta.url),
);
const CATALOG_PATH = fileURLToPath(
  new URL("../src/stickerPacks.json", import.meta.url),
);
const openPeeps = {
  id: "open-peeps",
  name: "Open Peeps",
  creator: "Pablo Stanley",
  sourceUrl: "https://www.openpeeps.com/",
  licenseName: "CC0 1.0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  categories: [
    { id: "bust", name: "Busts" },
    { id: "standing", name: "Standing" },
    { id: "sitting", name: "Sitting" },
    { id: "covid-19", name: "COVID-19" },
  ],
};

const openStickers = {
  id: "open-stickers",
  name: "Open Stickers",
  creator: "Craftwork",
  sourceUrl: "https://openstickers.craftwork.design/",
  licenseName: "Used with permission",
  licenseUrl: "https://craftwork.design/product/open-stickers",
  categories: [
    { id: "technologies", name: "Technologies" },
    { id: "nature", name: "Nature" },
    { id: "life", name: "Life" },
    { id: "shapes", name: "Shapes" },
  ],
};

const gameBoyCameraFrames = {
  id: "game-boy-camera-frames",
  name: "Game Boy Camera Frames",
  creator: "Nintendo",
  sourceUrl:
    "https://www.spriters-resource.com/game_boy_gbc/gameboycamera/asset/126906/",
  licenseName: "Used with permission",
  licenseUrl: "/sticker-packs/game-boy-camera-frames/SOURCE.md",
  categories: [{ id: "normal", name: "Normal frames" }],
};

const packDefinitions = [
  {
    pack: openPeeps,
    expectedAssets: 189,
    assetName(categoryId, basename) {
      const number = basename.match(/(\d+)$/)?.[1];
      if (!number) throw new Error(`Could not name ${categoryId}/${basename}.`);

      if (categoryId === "bust") return `Bust ${number}`;
      if (categoryId === "standing") return `Standing ${number}`;
      if (categoryId === "sitting") return `Sitting ${number}`;
      if (basename.startsWith("bust-mask-")) return `Masked bust ${number}`;
      if (basename.startsWith("doc-nurse-")) return `Doctor or nurse ${number}`;
      if (basename.startsWith("pose-mask-")) return `Masked standing ${number}`;
      if (basename.startsWith("sit-mask-")) return `Masked sitting ${number}`;
      throw new Error(`Could not name ${categoryId}/${basename}.`);
    },
  },
  {
    pack: openStickers,
    expectedAssets: 80,
    assetName(categoryId, basename) {
      const number = basename.match(/(\d+)$/)?.[1];
      if (!number) throw new Error(`Could not name ${categoryId}/${basename}.`);

      const singular = {
        technologies: "Tech",
        nature: "Nature",
        life: "Life",
        shapes: "Shape",
      }[categoryId];
      if (!singular) throw new Error(`Unknown Open Stickers category ${categoryId}.`);
      return `${singular} ${number}`;
    },
  },
  {
    pack: gameBoyCameraFrames,
    expectedAssets: 18,
    frame: { inset: 16 },
    assetName(categoryId, basename) {
      const number = basename.match(/^frame-(\d+)$/)?.[1];
      if (categoryId !== "normal" || !number) {
        throw new Error(`Could not name ${categoryId}/${basename}.`);
      }
      return `Frame ${Number(number)}`;
    },
  },
];

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function svgDimensions(svg, file) {
  const match = svg.match(/\bviewBox="([^"]+)"/);
  if (!match) throw new Error(`${file} has no SVG viewBox.`);

  const values = match[1].trim().split(/\s+/).map(Number);
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) {
    throw new Error(`${file} has an invalid SVG viewBox.`);
  }

  const width = Math.abs(values[2]);
  const height = Math.abs(values[3]);
  if (width === 0 || height === 0) {
    throw new Error(`${file} has an empty SVG viewBox.`);
  }
  return { width, height };
}

function pngDimensions(contents, file) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (
    contents.length < 24 ||
    !contents.subarray(0, signature.length).equals(signature) ||
    contents.toString("ascii", 12, 16) !== "IHDR"
  ) {
    throw new Error(`${file} is not a valid PNG.`);
  }

  const width = contents.readUInt32BE(16);
  const height = contents.readUInt32BE(20);
  if (width === 0 || height === 0) {
    throw new Error(`${file} has empty PNG dimensions.`);
  }
  return { width, height };
}

function imageDimensions(contents, file, extension) {
  if (extension === ".svg") {
    return svgDimensions(contents.toString("utf8"), file);
  }
  if (extension === ".png") {
    return pngDimensions(contents, file);
  }
  throw new Error(`${file} has an unsupported image format.`);
}

async function collectPackAssets(definition) {
  const assets = [];
  const { pack } = definition;

  for (const category of pack.categories) {
    const directory = path.join(ASSET_DIRECTORY, pack.id, category.id);
    const entries = (await readdir(directory))
      .filter((entry) => [".png", ".svg"].includes(path.extname(entry).toLowerCase()))
      .sort((left, right) =>
        left.localeCompare(right, undefined, { numeric: true }),
      );

    for (const entry of entries) {
      const extension = path.extname(entry).toLowerCase();
      const file = path.posix.join(pack.id, category.id, entry);
      const absolutePath = path.join(directory, entry);
      const contents = await readFile(absolutePath);
      if (extension === ".svg") {
        const source = contents.toString("utf8");
        if (/<(?:script|foreignObject|image)\b/i.test(source)) {
          throw new Error(`${file} contains unsupported embedded content.`);
        }
      }

      const basename = path.basename(entry, extension);
      assets.push({
        id: `${category.id}-${basename}`,
        packId: pack.id,
        categoryId: category.id,
        name: definition.assetName(category.id, basename),
        ...imageDimensions(contents, file, extension),
        file,
        bytes: contents.length,
        sha256: sha256(contents),
        ...(definition.frame ? { frame: { ...definition.frame } } : {}),
      });
    }
  }

  if (assets.length !== definition.expectedAssets) {
    throw new Error(
      `Expected ${definition.expectedAssets} ${pack.name} assets, found ${assets.length}.`,
    );
  }
  return assets;
}

const assets = (
  await Promise.all(packDefinitions.map((definition) => collectPackAssets(definition)))
).flat();
const catalog = {
  schemaVersion: 1,
  packs: packDefinitions.map((definition) => definition.pack),
  assets,
};

await writeFile(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Indexed ${catalog.assets.length} sticker pack assets.`);
