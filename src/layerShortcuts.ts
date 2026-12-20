export type LayerShortcut =
  | "duplicate"
  | "forward"
  | "backward"
  | "center-horizontal"
  | "center-vertical"
  | "toggle-lock"
  | "delete";

export type HistoryShortcut = "undo" | "redo";

type ShortcutEvent = Pick<
  KeyboardEvent,
  "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "repeat" | "shiftKey"
>;

export function layerShortcutFor(
  event: ShortcutEvent,
): LayerShortcut | null {
  if (event.repeat) return null;

  const primary = event.metaKey || event.ctrlKey;
  if (primary && !event.altKey && !event.shiftKey) {
    if (event.code === "KeyD") return "duplicate";
    if (event.code === "BracketRight") return "forward";
    if (event.code === "BracketLeft") return "backward";
  }
  if (primary && !event.altKey && event.shiftKey && event.code === "KeyL") {
    return "toggle-lock";
  }
  if (!primary && event.altKey && !event.shiftKey) {
    if (event.code === "KeyH") return "center-horizontal";
    if (event.code === "KeyV") return "center-vertical";
  }
  if (!primary && !event.altKey && !event.shiftKey) {
    if (event.key === "Backspace" || event.key === "Delete") return "delete";
  }
  return null;
}

export function historyShortcutFor(
  event: ShortcutEvent,
): HistoryShortcut | null {
  if (event.repeat || event.altKey) return null;
  const primary = event.metaKey || event.ctrlKey;
  if (!primary || event.code !== "KeyZ") return null;
  return event.shiftKey ? "redo" : "undo";
}
