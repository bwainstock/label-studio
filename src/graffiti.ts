export interface GraffitiPoint {
  x: number;
  y: number;
}

export type SprayPattern = "mist" | "dense" | "splatter";

export type GraffitiBrush =
  | { tool: "pen"; width: number }
  | { tool: "spray"; width: number; pattern: SprayPattern };

export interface PenGesture {
  id: string;
  tool: "pen";
  width: number;
  points: GraffitiPoint[];
}

export interface SprayGesture {
  id: string;
  tool: "spray";
  width: number;
  pattern: SprayPattern;
  seed: number;
  points: GraffitiPoint[];
}

export type GraffitiGesture = PenGesture | SprayGesture;

export interface SprayDot extends GraffitiPoint {
  radius: number;
}

const sprayConfigs: Record<
  SprayPattern,
  {
    dotsPerPoint: number;
    spread: number;
    minimumDot: number;
    maximumDot: number;
  }
> = {
  mist: {
    dotsPerPoint: 6,
    spread: 1.9,
    minimumDot: 0.04,
    maximumDot: 0.1,
  },
  dense: {
    dotsPerPoint: 12,
    spread: 1.35,
    minimumDot: 0.06,
    maximumDot: 0.14,
  },
  splatter: {
    dotsPerPoint: 6,
    spread: 2.5,
    minimumDot: 0.12,
    maximumDot: 0.32,
  },
};

function randomSeed(): number {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0];
}

function pointDistance(left: GraffitiPoint, right: GraffitiPoint): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

function randomGenerator(seed: number): () => number {
  let state = seed || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function beginGraffitiGesture(
  point: GraffitiPoint,
  brush: GraffitiBrush,
  seed = randomSeed(),
): GraffitiGesture {
  const width = Math.max(1, brush.width);
  if (brush.tool === "pen") {
    return {
      id: crypto.randomUUID(),
      tool: "pen",
      width,
      points: [point],
    };
  }

  return {
    id: crypto.randomUUID(),
    tool: "spray",
    width,
    pattern: brush.pattern,
    seed,
    points: [point],
  };
}

export function extendGraffitiGesture(
  gesture: GraffitiGesture,
  point: GraffitiPoint,
): GraffitiGesture {
  const lastPoint = gesture.points.at(-1);
  const minimumDistance = Math.max(
    0.75,
    gesture.width * (gesture.tool === "pen" ? 0.12 : 0.4),
  );
  if (lastPoint && pointDistance(lastPoint, point) < minimumDistance) {
    return gesture;
  }
  return { ...gesture, points: [...gesture.points, point] };
}

export function sprayDotsForGesture(gesture: SprayGesture): SprayDot[] {
  const config = sprayConfigs[gesture.pattern];
  return gesture.points.flatMap((point, pointIndex) => {
    const random = randomGenerator(
      gesture.seed ^ Math.imul(pointIndex + 1, 0x9e3779b1),
    );
    return Array.from({ length: config.dotsPerPoint }, () => {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * gesture.width * config.spread;
      const radiusScale =
        config.minimumDot + random() * (config.maximumDot - config.minimumDot);
      return {
        x: point.x + Math.cos(angle) * distance,
        y: point.y + Math.sin(angle) * distance,
        radius: Math.max(0.6, gesture.width * radiusScale),
      };
    });
  });
}
