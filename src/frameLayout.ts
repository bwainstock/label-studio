export interface FrameSlice {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  crop: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface FrameLayoutOptions {
  sourceWidth: number;
  sourceHeight: number;
  inset: number;
  width: number;
  height: number;
}

const EPSILON = 0.000001;

export function createFrameSlices({
  sourceWidth,
  sourceHeight,
  inset,
  width,
  height,
}: FrameLayoutOptions): FrameSlice[] {
  if (
    sourceWidth <= inset * 2 ||
    sourceHeight <= inset * 2 ||
    inset <= 0 ||
    width <= 0 ||
    height <= 0
  ) {
    return [];
  }

  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const border = inset * scale;
  const horizontalSourceLength = sourceWidth - inset * 2;
  const verticalSourceLength = sourceHeight - inset * 2;
  const slices: FrameSlice[] = [];

  function fitHorizontalEdge(keyPrefix: string, cropY: number, y: number) {
    const edgeStart = border;
    const edgeEnd = width - border;
    const mainWidth = horizontalSourceLength * scale;
    const mainX = (width - mainWidth) / 2;
    const fillerSourceLength = horizontalSourceLength / 4;
    const fillerWidth = fillerSourceLength * scale;
    let index = 0;
    let x = mainX;

    while (x > edgeStart + EPSILON) {
      const pieceWidth = Math.min(fillerWidth, x - edgeStart);
      const cropWidth = pieceWidth / scale;
      x -= pieceWidth;
      slices.push({
        key: `edge-${keyPrefix}-before-${index}`,
        x,
        y,
        width: pieceWidth,
        height: border,
        crop: {
          x: inset + fillerSourceLength - cropWidth,
          y: cropY,
          width: cropWidth,
          height: inset,
        },
      });
      index += 1;
    }

    slices.push({
      key: `edge-${keyPrefix}-center`,
      x: mainX,
      y,
      width: mainWidth,
      height: border,
      crop: {
        x: inset,
        y: cropY,
        width: horizontalSourceLength,
        height: inset,
      },
    });

    x = mainX + mainWidth;
    index = 0;
    while (x < edgeEnd - EPSILON) {
      const pieceWidth = Math.min(fillerWidth, edgeEnd - x);
      slices.push({
        key: `edge-${keyPrefix}-after-${index}`,
        x,
        y,
        width: pieceWidth,
        height: border,
        crop: {
          x: sourceWidth - inset - fillerSourceLength,
          y: cropY,
          width: pieceWidth / scale,
          height: inset,
        },
      });
      x += pieceWidth;
      index += 1;
    }
  }

  function fitVerticalEdge(keyPrefix: string, cropX: number, x: number) {
    const edgeStart = border;
    const edgeEnd = height - border;
    const mainHeight = verticalSourceLength * scale;
    const mainY = (height - mainHeight) / 2;
    const fillerSourceLength = verticalSourceLength / 4;
    const fillerHeight = fillerSourceLength * scale;
    let index = 0;
    let y = mainY;

    while (y > edgeStart + EPSILON) {
      const pieceHeight = Math.min(fillerHeight, y - edgeStart);
      const cropHeight = pieceHeight / scale;
      y -= pieceHeight;
      slices.push({
        key: `edge-${keyPrefix}-before-${index}`,
        x,
        y,
        width: border,
        height: pieceHeight,
        crop: {
          x: cropX,
          y: inset + fillerSourceLength - cropHeight,
          width: inset,
          height: cropHeight,
        },
      });
      index += 1;
    }

    slices.push({
      key: `edge-${keyPrefix}-center`,
      x,
      y: mainY,
      width: border,
      height: mainHeight,
      crop: {
        x: cropX,
        y: inset,
        width: inset,
        height: verticalSourceLength,
      },
    });

    y = mainY + mainHeight;
    index = 0;
    while (y < edgeEnd - EPSILON) {
      const pieceHeight = Math.min(fillerHeight, edgeEnd - y);
      slices.push({
        key: `edge-${keyPrefix}-after-${index}`,
        x,
        y,
        width: border,
        height: pieceHeight,
        crop: {
          x: cropX,
          y: sourceHeight - inset - fillerSourceLength,
          width: inset,
          height: pieceHeight / scale,
        },
      });
      y += pieceHeight;
      index += 1;
    }
  }

  fitHorizontalEdge("top", 0, 0);
  fitHorizontalEdge("bottom", sourceHeight - inset, height - border);
  fitVerticalEdge("left", 0, 0);
  fitVerticalEdge("right", sourceWidth - inset, width - border);

  slices.push(
    {
      key: "top-left",
      x: 0,
      y: 0,
      width: border,
      height: border,
      crop: { x: 0, y: 0, width: inset, height: inset },
    },
    {
      key: "top-right",
      x: width - border,
      y: 0,
      width: border,
      height: border,
      crop: {
        x: sourceWidth - inset,
        y: 0,
        width: inset,
        height: inset,
      },
    },
    {
      key: "bottom-left",
      x: 0,
      y: height - border,
      width: border,
      height: border,
      crop: {
        x: 0,
        y: sourceHeight - inset,
        width: inset,
        height: inset,
      },
    },
    {
      key: "bottom-right",
      x: width - border,
      y: height - border,
      width: border,
      height: border,
      crop: {
        x: sourceWidth - inset,
        y: sourceHeight - inset,
        width: inset,
        height: inset,
      },
    },
  );

  return slices;
}
