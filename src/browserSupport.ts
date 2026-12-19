export interface BrowserIdentity {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

export function isIosDevice(identity: BrowserIdentity): boolean {
  return (
    /iPad|iPhone|iPod/.test(identity.userAgent) ||
    (identity.platform === "MacIntel" && identity.maxTouchPoints > 1)
  );
}

export function needsBluefy(
  identity: BrowserIdentity,
  webBluetoothSupported: boolean,
): boolean {
  return isIosDevice(identity) && !webBluetoothSupported;
}
