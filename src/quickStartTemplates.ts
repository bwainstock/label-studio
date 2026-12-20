import {
  createQrLayer,
  createTextLayer,
  type EditorDocument,
  type TextLayer,
} from "./editorModel";

export type QuickStartTemplate = "blank" | "shipping" | "qr";

function positionedText(
  text: string,
  x: number,
  y: number,
  fontSize: number,
): TextLayer {
  return {
    ...createTextLayer(text),
    x,
    y,
    fontSize,
  };
}

export function createQuickStartDocument(
  template: QuickStartTemplate,
  width: number,
  height: number,
): EditorDocument {
  if (template === "blank") return { layers: [] };

  if (template === "shipping") {
    return {
      layers: [
        positionedText("SHIP TO", width * 0.08, height * 0.07, 18),
        positionedText("Recipient name", width * 0.08, height * 0.13, 34),
        positionedText("Street address", width * 0.08, height * 0.23, 24),
        positionedText("City, State ZIP", width * 0.08, height * 0.3, 24),
        positionedText(
          "FROM: Your name · City, State",
          width * 0.08,
          height * 0.82,
          18,
        ),
      ],
    };
  }

  const qr = createQrLayer("https://printer.b4rry.net");
  const qrSize = Math.min(width * 0.58, height * 0.58);
  qr.width = qrSize;
  qr.height = qrSize;
  qr.x = (width - qrSize) / 2;
  qr.y = Math.max(height * 0.16, (height - qrSize) / 2);

  const caption = positionedText("Scan me", width * 0.08, height * 0.08, 30);
  return { layers: [qr, caption] };
}
