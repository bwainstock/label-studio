import type { Orientation } from "./labelPresets";

export interface BrowserIdentity {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

export function isIpadDevice(identity: BrowserIdentity): boolean {
  return (
    /iPad/.test(identity.userAgent) ||
    (identity.platform === "MacIntel" && identity.maxTouchPoints > 1)
  );
}

export function isIosDevice(identity: BrowserIdentity): boolean {
  return (
    /iPhone|iPod/.test(identity.userAgent) ||
    isIpadDevice(identity)
  );
}

export function needsBluefy(
  identity: BrowserIdentity,
  webBluetoothSupported: boolean,
): boolean {
  return isIosDevice(identity) && !webBluetoothSupported;
}

export function getViewportOrientation(
  width: number,
  height: number,
): Orientation {
  return height >= width ? "portrait" : "landscape";
}
