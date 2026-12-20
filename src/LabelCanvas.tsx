import Konva from "konva";
import QRCode from "qrcode";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import useImage from "use-image";
import {
  BaseLayer,
  EditorDocument,
  EditorLayer,
  GraffitiLayer,
  PhotoLayer,
  QrLayer,
  StickerLayer,
  TextLayer,
  updateLayer,
} from "./editorModel";
import { createFrameSlices } from "./frameLayout";
import {
  beginGraffitiGesture,
  extendGraffitiGesture,
  sprayDotsForGesture,
  type GraffitiBrush,
  type GraffitiGesture,
  type GraffitiPoint,
  type SprayGesture,
} from "./graffiti";
import { shouldRotateForPrint } from "./labelPresets";
import { getSticker } from "./stickerCatalog";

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
  graffitiBrush: GraffitiBrush | null;
  graffitiLayerId: string | null;
  onGraffitiGesture: (
    layerId: string,
    gesture: GraffitiGesture,
  ) => void;
}

interface LayerNodeProps<T extends EditorLayer> {
  layer: T;
  registerNode: (id: string, node: Konva.Node | null) => void;
  onSelect: () => void;
  onChange: (patch: Partial<T>) => void;
  onDragMove: (node: Konva.Node) => void;
  interactive: boolean;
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
  interactive,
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
      draggable={interactive && !layer.locked}
      listening={interactive}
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
  interactive,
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
      draggable={interactive && !layer.locked}
      listening={interactive}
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
  interactive,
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
      draggable={interactive && !layer.locked}
      listening={interactive}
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
  interactive,
}: LayerNodeProps<StickerLayer>) {
  const sticker = getSticker(layer.stickerId);
  const [image] = useImage(sticker?.imageSource ?? "", "anonymous");
  const frameSlices = useMemo(
    () =>
      sticker?.frameInset
        ? createFrameSlices({
            sourceWidth: sticker.naturalWidth,
            sourceHeight: sticker.naturalHeight,
            inset: sticker.frameInset,
            width: layer.width,
            height: layer.height,
          })
        : [],
    [layer.height, layer.width, sticker],
  );
  if (!image) return null;
  if (sticker?.frameInset) {
    return (
      <Group
        ref={(node) => registerNode(layer.id, node)}
        x={layer.x}
        y={layer.y}
        rotation={layer.rotation}
        scaleX={layer.scaleX}
        scaleY={layer.scaleY}
        draggable={interactive && !layer.locked}
        listening={interactive}
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={(event) => onDragMove(event.target)}
        onDragEnd={(event) => onChange(transformPatch(event.target))}
        onTransformEnd={(event) => onChange(transformPatch(event.target))}
      >
        {frameSlices.map((slice) => (
          <KonvaImage
            key={slice.key}
            image={image}
            x={slice.x}
            y={slice.y}
            width={slice.width}
            height={slice.height}
            crop={slice.crop}
            listening={interactive}
          />
        ))}
      </Group>
    );
  }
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
      draggable={interactive && !layer.locked}
      listening={interactive}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    />
  );
}

function SprayGestureNode({
  gesture,
  interactive,
}: {
  gesture: SprayGesture;
  interactive: boolean;
}) {
  const dots = useMemo(() => sprayDotsForGesture(gesture), [gesture]);
  return (
    <>
      {dots.map((dot, index) => (
        <Circle
          key={`${gesture.id}-${index}`}
          x={dot.x}
          y={dot.y}
          radius={dot.radius}
          fill="#111111"
          listening={interactive}
        />
      ))}
    </>
  );
}

function GraffitiGestureNode({
  gesture,
  interactive,
}: {
  gesture: GraffitiGesture;
  interactive: boolean;
}) {
  if (gesture.tool === "spray") {
    return <SprayGestureNode gesture={gesture} interactive={interactive} />;
  }
  if (gesture.points.length === 1) {
    return (
      <Circle
        x={gesture.points[0].x}
        y={gesture.points[0].y}
        radius={gesture.width / 2}
        fill="#111111"
        listening={interactive}
      />
    );
  }
  return (
    <Line
      points={gesture.points.flatMap((point) => [point.x, point.y])}
      stroke="#111111"
      strokeWidth={gesture.width}
      lineCap="round"
      lineJoin="round"
      tension={0.25}
      listening={interactive}
    />
  );
}

function GraffitiNode({
  layer,
  registerNode,
  onSelect,
  onChange,
  onDragMove,
  interactive,
  draftGesture,
}: LayerNodeProps<GraffitiLayer> & { draftGesture?: GraffitiGesture }) {
  return (
    <Group
      ref={(node) => registerNode(layer.id, node)}
      x={layer.x}
      y={layer.y}
      rotation={layer.rotation}
      scaleX={layer.scaleX}
      scaleY={layer.scaleY}
      draggable={interactive && !layer.locked}
      listening={interactive}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(event) => onDragMove(event.target)}
      onDragEnd={(event) => onChange(transformPatch(event.target))}
      onTransformEnd={(event) => onChange(transformPatch(event.target))}
    >
      {layer.gestures.map((gesture) => (
        <GraffitiGestureNode
          key={gesture.id}
          gesture={gesture}
          interactive={interactive}
        />
      ))}
      {draftGesture ? (
        <GraffitiGestureNode gesture={draftGesture} interactive={false} />
      ) : null}
    </Group>
  );
}

interface GraffitiDraft {
  layerId: string;
  gesture: GraffitiGesture;
}

const LabelCanvas = forwardRef<LabelCanvasHandle, LabelCanvasProps>(function LabelCanvas(
  {
    widthMm,
    heightMm,
    document,
    onDocumentChange,
    selection,
    onSelectionChange,
    graffitiBrush,
    graffitiLayerId,
    onGraffitiGesture,
  },
  ref,
) {
  const width = widthMm * EDITOR_PIXELS_PER_MM;
  const height = heightMm * EDITOR_PIXELS_PER_MM;
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeRefs = useRef<Record<string, Konva.Node>>({});
  const graffitiDraftRef = useRef<GraffitiDraft | null>(null);
  const [displayScale, setDisplayScale] = useState(1);
  const [graffitiDraft, setGraffitiDraft] = useState<GraffitiDraft | null>(null);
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
      !graffitiBrush && selection && selectedLayer && !selectedLayer.locked
        ? nodeRefs.current[selection]
        : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [document, graffitiBrush, selectedLayer, selection]);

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

  function localGraffitiPoint(
    stage: Konva.Stage,
    layerId: string,
  ): GraffitiPoint | null {
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    const node = nodeRefs.current[layerId];
    if (!node) return pointer;
    return node.getAbsoluteTransform().copy().invert().point(pointer);
  }

  function setDraft(nextDraft: GraffitiDraft | null) {
    graffitiDraftRef.current = nextDraft;
    setGraffitiDraft(nextDraft);
  }

  function startGraffiti(event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (!graffitiBrush || !graffitiLayerId) return false;
    event.evt.preventDefault();
    const stage = event.target.getStage();
    if (!stage) return true;
    const point = localGraffitiPoint(stage, graffitiLayerId);
    if (!point) return true;
    setDraft({
      layerId: graffitiLayerId,
      gesture: beginGraffitiGesture(point, graffitiBrush),
    });
    onSelectionChange(graffitiLayerId);
    return true;
  }

  function continueGraffiti(
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
  ) {
    const current = graffitiDraftRef.current;
    if (!current) return;
    event.evt.preventDefault();
    const stage = event.target.getStage();
    if (!stage) return;
    const point = localGraffitiPoint(stage, current.layerId);
    if (!point) return;
    const gesture = extendGraffitiGesture(current.gesture, point);
    if (gesture !== current.gesture) {
      setDraft({ ...current, gesture });
    }
  }

  function finishGraffiti() {
    const current = graffitiDraftRef.current;
    if (!current) return;
    setDraft(null);
    onGraffitiGesture(current.layerId, current.gesture);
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
      interactive: !graffitiBrush,
    };
    if (layer.kind === "photo") return <PhotoNode {...props} layer={layer} />;
    if (layer.kind === "text") return <TextNode {...props} layer={layer} />;
    if (layer.kind === "qr") return <QrNode {...props} layer={layer} />;
    if (layer.kind === "sticker") return <StickerNode {...props} layer={layer} />;
    return (
      <GraffitiNode
        {...props}
        layer={layer}
        draftGesture={
          graffitiDraft?.layerId === layer.id
            ? graffitiDraft.gesture
            : undefined
        }
      />
    );
  }

  return (
    <div
      ref={hostRef}
      className={`responsive-canvas-host ${graffitiBrush ? "graffiti-active" : ""}`}
    >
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
              if (startGraffiti(event)) return;
              if (
                event.target === event.target.getStage() ||
                event.target.name() === "label-background"
              ) {
                onSelectionChange(null);
              }
            }}
            onTouchStart={(event) => {
              if (startGraffiti(event)) return;
              if (
                event.target === event.target.getStage() ||
                event.target.name() === "label-background"
              ) {
                onSelectionChange(null);
              }
            }}
            onMouseMove={continueGraffiti}
            onTouchMove={continueGraffiti}
            onMouseUp={finishGraffiti}
            onTouchEnd={finishGraffiti}
            onMouseLeave={finishGraffiti}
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
