import Konva from "konva";
import QRCode from "qrcode";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Image as KonvaImage, Layer, Rect, Stage, Text, Transformer } from "react-konva";
import useImage from "use-image";
import {
  BaseLayer,
  EditorDocument,
  EditorLayer,
  PhotoLayer,
  QrLayer,
  StickerLayer,
  TextLayer,
  updateLayer,
} from "./editorModel";
import { shouldRotateForPrint } from "./labelPresets";
import { stickerImageSource } from "./stickerCatalog";

export const EDITOR_PIXELS_PER_MM = 4;
export const PRINT_DOTS_PER_MM = 203 / 25.4;

export interface LabelCanvasHandle {
  exportPrintCanvas: (mediaWidthMm: number, mediaHeightMm: number) => HTMLCanvasElement;
  centerSelection: (axis: "horizontal" | "vertical") => void;
}

interface LabelCanvasProps {
  widthMm: number;
  heightMm: number;
  document: EditorDocument;
  onDocumentChange: (document: EditorDocument) => void;
  selection: string | null;
  onSelectionChange: (selection: string | null) => void;
}

interface LayerNodeProps<T extends EditorLayer> {
  layer: T;
  registerNode: (id: string, node: Konva.Node | null) => void;
  onSelect: () => void;
  onChange: (patch: Partial<T>) => void;
  onDragMove: (node: Konva.Node) => void;
}

function transformPatch(node: Konva.Node): Partial<BaseLayer> {
  return {
    x: node.x(),
    y: node.y(),
    rotation: node.rotation(),
    scaleX: node.scaleX(),
    scaleY: node.scaleY(),
  };
}

function PhotoNode({
  layer,
  registerNode,
  onSelect,
  onChange,
  onDragMove,
}: LayerNodeProps<PhotoLayer>) {
  const [image] = useImage(layer.src, "anonymous");
  if (!image) return null;
  return (
    <KonvaImage
      ref={(node) => registerNode(layer.id, node)}
      image={image}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    />
  );
}

function TextNode({
  layer,
  registerNode,
  onSelect,
  onChange,
  onDragMove,
}: LayerNodeProps<TextLayer>) {
  return (
    <Text
      ref={(node) => registerNode(layer.id, node)}
      text={layer.text}
      x={layer.x}
      y={layer.y}
      fontSize={layer.fontSize}
      fontFamily="Arial, Helvetica, sans-serif"
      fill="#111111"
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    />
  );
}

function QrNode({
  layer,
  registerNode,
  onSelect,
  onChange,
  onDragMove,
}: LayerNodeProps<QrLayer>) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(layer.value || " ", {
      width: 512,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    }).then((value) => {
      if (active) setSrc(value);
    });
    return () => {
      active = false;
    };
  }, [layer.value]);
  const [image] = useImage(src, "anonymous");
  if (!image) return null;
  return (
    <KonvaImage
      ref={(node) => registerNode(layer.id, node)}
      image={image}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    />
  );
}

function StickerNode({
  layer,
  registerNode,
  onSelect,
  onChange,
  onDragMove,
}: LayerNodeProps<StickerLayer>) {
  const [image] = useImage(stickerImageSource(layer.stickerId), "anonymous");
  if (!image) return null;
  return (
    <KonvaImage
      ref={(node) => registerNode(layer.id, node)}
      image={image}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    />
  );
}

const LabelCanvas = forwardRef<LabelCanvasHandle, LabelCanvasProps>(function LabelCanvas(
  {
    widthMm,
    heightMm,
    document,
    onDocumentChange,
    selection,
    onSelectionChange,
  },
  ref,
) {
  const width = widthMm * EDITOR_PIXELS_PER_MM;
  const height = heightMm * EDITOR_PIXELS_PER_MM;
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeRefs = useRef<Record<string, Konva.Node>>({});
  const [displayScale, setDisplayScale] = useState(1);
  const selectedLayer = document.layers.find((layer) => layer.id === selection) ?? null;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const updateScale = () => {
      if (host.clientWidth === 0 || host.clientHeight === 0) return;
      setDisplayScale(Math.min(1, host.clientWidth / width, host.clientHeight / height));
    };
    const observer = new ResizeObserver(updateScale);
    observer.observe(host);
    window.visualViewport?.addEventListener("resize", updateScale);
    updateScale();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", updateScale);
    };
  }, [height, width]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node =
      selection && selectedLayer && !selectedLayer.locked
        ? nodeRefs.current[selection]
        : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [document, selectedLayer, selection]);

  useImperativeHandle(ref, () => ({
    exportPrintCanvas(mediaWidthMm: number, mediaHeightMm: number) {
      const stage = stageRef.current;
      if (!stage) throw new Error("The label editor is not ready.");
      const transformer = transformerRef.current;
      const transformerWasVisible = transformer?.visible() ?? false;
      transformer?.visible(false);
      stage.draw();
      const source = stage.toCanvas({ pixelRatio: 1 });
      transformer?.visible(transformerWasVisible);
      stage.draw();

      const output = globalThis.document.createElement("canvas");
      output.width = Math.round(mediaWidthMm * PRINT_DOTS_PER_MM);
      output.height = Math.round(mediaHeightMm * PRINT_DOTS_PER_MM);
      const context = output.getContext("2d");
      if (!context) throw new Error("Could not create the print canvas.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, output.width, output.height);
      if (
        shouldRotateForPrint(
          { widthMm, heightMm },
          { widthMm: mediaWidthMm, heightMm: mediaHeightMm },
        )
      ) {
        context.translate(output.width, 0);
        context.rotate(Math.PI / 2);
        context.drawImage(source, 0, 0, output.height, output.width);
      } else {
        context.drawImage(source, 0, 0, output.width, output.height);
      }
      return output;
    },
    centerSelection(axis) {
      if (!selection) return;
      const stage = stageRef.current;
      const node = nodeRefs.current[selection];
      if (!stage || !node) return;
      const bounds = node.getClientRect({ relativeTo: stage });
      const patch =
        axis === "horizontal"
          ? { x: node.x() + width / 2 - (bounds.x + bounds.width / 2) }
          : { y: node.y() + height / 2 - (bounds.y + bounds.height / 2) };
      onDocumentChange(updateLayer(document, selection, patch));
    },
  }));

  function registerNode(id: string, node: Konva.Node | null) {
    if (node) nodeRefs.current[id] = node;
    else delete nodeRefs.current[id];
  }

  function snapNode(node: Konva.Node) {
    const stage = stageRef.current;
    if (!stage) return;
    const bounds = node.getClientRect({ relativeTo: stage });
    const threshold = 7;
    const horizontalDelta = width / 2 - (bounds.x + bounds.width / 2);
    const verticalDelta = height / 2 - (bounds.y + bounds.height / 2);
    if (Math.abs(horizontalDelta) <= threshold) node.x(node.x() + horizontalDelta);
    if (Math.abs(verticalDelta) <= threshold) node.y(node.y() + verticalDelta);
  }

  function renderLayer(layer: EditorLayer) {
    if (layer.hidden) return null;
    const props = {
      key: layer.id,
      layer: layer as never,
      registerNode,
      onSelect: () => onSelectionChange(layer.id),
      onChange: (patch: Partial<EditorLayer>) =>
        onDocumentChange(updateLayer(document, layer.id, patch)),
      onDragMove: snapNode,
    };
    if (layer.kind === "photo") return <PhotoNode {...props} layer={layer} />;
    if (layer.kind === "text") return <TextNode {...props} layer={layer} />;
    if (layer.kind === "qr") return <QrNode {...props} layer={layer} />;
    return <StickerNode {...props} layer={layer} />;
  }

  return (
    <div ref={hostRef} className="responsive-canvas-host">
      <div
        className="label-shadow responsive-canvas-frame"
        style={{ width: width * displayScale, height: height * displayScale }}
      >
        <div
          className="label-stage-scaler"
          style={{ width, height, transform: `scale(${displayScale})` }}
        >
          <Stage
            ref={stageRef}
            width={width}
            height={height}
            onMouseDown={(event) => {
              if (
                event.target === event.target.getStage() ||
                event.target.name() === "label-background"
              ) {
                onSelectionChange(null);
              }
            }}
            onTouchStart={(event) => {
              if (
                event.target === event.target.getStage() ||
                event.target.name() === "label-background"
              ) {
                onSelectionChange(null);
              }
            }}
          >
            <Layer clipX={0} clipY={0} clipWidth={width} clipHeight={height}>
              <Rect
                name="label-background"
                x={0}
                y={0}
                width={width}
                height={height}
                fill="#ffffff"
              />
              {document.layers.map(renderLayer)}
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={selectedLayer?.kind !== "text"}
                anchorStroke="#2f6d4f"
                anchorFill="#ffffff"
                borderStroke="#2f6d4f"
                anchorSize={10}
                boundBoxFunc={(oldBox, newBox) =>
                  Math.abs(newBox.width) < 12 || Math.abs(newBox.height) < 12
                    ? oldBox
                    : newBox
                }
              />
            </Layer>
          </Stage>
        </div>
      </div>
    </div>
  );
});

export default LabelCanvas;
