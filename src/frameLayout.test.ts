import { describe, expect, it } from "vitest";
import { createFrameSlices } from "./frameLayout";

function expectUndistorted(width: number, height: number) {
  const slices = createFrameSlices({
    sourceWidth: 160,
    sourceHeight: 144,
    inset: 16,
    width,
    height,
  });

  expect(slices.length).toBeGreaterThanOrEqual(8);
  for (const slice of slices) {
    expect(slice.width / slice.crop.width).toBeCloseTo(
      slice.height / slice.crop.height,
    );
    expect(slice.crop.x).toBeGreaterThanOrEqual(0);
    expect(slice.crop.y).toBeGreaterThanOrEqual(0);
    expect(slice.crop.x + slice.crop.width).toBeLessThanOrEqual(160);
    expect(slice.crop.y + slice.crop.height).toBeLessThanOrEqual(144);
  }

  const corner = slices.find((slice) => slice.key === "top-left")!;
  expect(corner.width).toBeCloseTo(corner.height);

  const top = slices.filter((slice) => slice.key.startsWith("edge-top-"));
  const left = slices.filter((slice) => slice.key.startsWith("edge-left-"));
  expect(
    top.reduce((total, slice) => total + slice.width, 0),
  ).toBeCloseTo(width - corner.width * 2);
  expect(
    left.reduce((total, slice) => total + slice.height, 0),
  ).toBeCloseTo(height - corner.height * 2);
}

describe("frame layout", () => {
  it("tiles vertical edges for a 4x6 portrait label without stretching", () => {
    const slices = createFrameSlices({
      sourceWidth: 160,
      sourceHeight: 144,
      inset: 16,
      width: 406.4,
      height: 609.6,
    });

    expect(
      slices.filter((slice) => slice.key.startsWith("edge-top-")),
    ).toHaveLength(1);
    expect(
      slices.filter((slice) => slice.key.startsWith("edge-left-")).length,
    ).toBeGreaterThan(1);
    expectUndistorted(406.4, 609.6);
  });

  it("tiles horizontal edges for a 4x3 landscape label without stretching", () => {
    const slices = createFrameSlices({
      sourceWidth: 160,
      sourceHeight: 144,
      inset: 16,
      width: 406.4,
      height: 304.8,
    });

    expect(
      slices.filter((slice) => slice.key.startsWith("edge-top-")).length,
    ).toBeGreaterThan(1);
    expect(
      slices.filter((slice) => slice.key.startsWith("edge-left-")),
    ).toHaveLength(1);
    expectUndistorted(406.4, 304.8);
  });

  it("does not render a center tile over the photo opening", () => {
    const slices = createFrameSlices({
      sourceWidth: 160,
      sourceHeight: 144,
      inset: 16,
      width: 406.4,
      height: 609.6,
    });
    const corner = slices.find((slice) => slice.key === "top-left")!;
    const center = { x: 203.2, y: 304.8 };

    expect(
      slices.some(
        (slice) =>
          center.x >= slice.x &&
          center.x <= slice.x + slice.width &&
          center.y >= slice.y &&
          center.y <= slice.y + slice.height,
      ),
    ).toBe(false);
    expect(corner.width).toBeCloseTo(40.64);
  });

  it("keeps a centered edge label single and centered on a wide landscape frame", () => {
    const width = 609.6;
    const slices = createFrameSlices({
      sourceWidth: 160,
      sourceHeight: 144,
      inset: 16,
      width,
      height: 406.4,
    });
    const bottom = slices.filter((slice) =>
      slice.key.startsWith("edge-bottom-"),
    );
    const protectedStart = 48;
    const protectedEnd = 112;
    const protectedSlices = bottom.filter(
      (slice) =>
        slice.crop.x < protectedEnd &&
        slice.crop.x + slice.crop.width > protectedStart,
    );
    const centerSlice = bottom.find(
      (slice) =>
        slice.crop.x <= 80 && slice.crop.x + slice.crop.width >= 80,
    )!;
    const centerX =
      centerSlice.x +
      (80 - centerSlice.crop.x) *
        (centerSlice.width / centerSlice.crop.width);

    expect(protectedSlices).toHaveLength(1);
    expect(centerX).toBeCloseTo(width / 2);
  });
});
