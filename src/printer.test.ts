import { describe, expect, it, vi } from "vitest";
import {
  buildTsplJobFromRaster,
  rasterizePixels,
  rasterToMonochromePixels,
  sendJob,
} from "./printer";

function imageData(pixels: number[]): Uint8ClampedArray {
  const image = new Uint8ClampedArray(pixels.length * 4);
  for (let index = 0; index < pixels.length; index += 1) {
    const offset = index * 4;
    image[offset] = pixels[index];
    image[offset + 1] = pixels[index];
    image[offset + 2] = pixels[index];
    image[offset + 3] = 255;
  }
  return image;
}

describe("thermal raster encoding", () => {
  it("packs black pixels most-significant-bit first", () => {
    const pixels = imageData([0, 255, 0, 255, 255, 255, 255, 0]);
    expect(rasterizePixels(pixels, 8, 1, 128, false, false)).toEqual(
      new Uint8Array([0x5e]),
    );
  });

  it("adds a TSPL bitmap command and print footer", () => {
    const raster = new Uint8Array([0x5e]);
    const job = buildTsplJobFromRaster(8, 1, raster, {
      widthMm: 50.8,
      heightMm: 25.4,
      copies: 2,
      density: 8,
      threshold: 128,
      dither: false,
      invert: false,
    });
    const text = new TextDecoder().decode(job);
    expect(text).toContain("BITMAP 0,0,1,1,0,");
    expect(text).toContain("PRINT 2,1");

    const marker = new TextEncoder().encode("BITMAP 0,0,1,1,0,");
    const markerStart = job.findIndex((byte, index) =>
      marker.every((markerByte, markerIndex) => job[index + markerIndex] === markerByte),
    );
    expect(markerStart).toBeGreaterThanOrEqual(0);
    expect(job[markerStart + marker.length]).toBe(0x5e);
  });

  it("reconstructs the exact black and white printer output", () => {
    const pixels = rasterToMonochromePixels(new Uint8Array([0x5e]), 8, 1);
    expect(Array.from(pixels.filter((_, index) => index % 4 === 0))).toEqual([
      0, 255, 0, 255, 255, 255, 255, 0,
    ]);
  });

  it("batches fast writes behind acknowledged checkpoints and throttles progress", async () => {
    const writeValueWithoutResponse = vi.fn(async () => undefined);
    const writeValueWithResponse = vi.fn(async () => undefined);
    const characteristic = {
      properties: { write: true, writeWithoutResponse: true },
      writeValueWithoutResponse,
      writeValueWithResponse,
    } as unknown as BluetoothRemoteGATTCharacteristic;
    const progress = vi.fn();

    await sendJob(characteristic, new Uint8Array(18_000), progress);

    expect(writeValueWithoutResponse).toHaveBeenCalledTimes(87);
    expect(writeValueWithResponse).toHaveBeenCalledTimes(13);
    expect(progress.mock.calls.length).toBeLessThanOrEqual(51);
    expect(progress).toHaveBeenLastCalledWith(18_000, 18_000);
  });
});
