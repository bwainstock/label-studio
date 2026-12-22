export type PrintWorkflowState =
  | {
      kind: "browser-blocked";
      title: string;
      detail: string;
      action: "install-bluefy" | "change-browser";
    }
  | {
      kind: "disconnected";
      title: string;
      detail: string;
      action: "connect";
    }
  | {
      kind: "connecting";
      title: string;
      detail: string;
      action: null;
    }
  | {
      kind: "ready";
      title: string;
      detail: string;
      action: "print";
    }
  | {
      kind: "printing";
      title: string;
      detail: string;
      action: null;
      progress: number;
    };

interface PrintWorkflowStateInput {
  connectedPrinterName?: string | null;
  isConnecting: boolean;
  isPrinting: boolean;
  printProgress: number;
  webBluetoothSupported: boolean;
  iosNeedsBluefy: boolean;
}

export function printProgressPercent(sent: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((sent / total) * 100)));
}

export function getPrintWorkflowState({
  connectedPrinterName,
  isConnecting,
  isPrinting,
  printProgress,
  webBluetoothSupported,
  iosNeedsBluefy,
}: PrintWorkflowStateInput): PrintWorkflowState {
  if (iosNeedsBluefy) {
    return {
      kind: "browser-blocked",
      title: "Bluefy is required on iPhone",
      detail: "Install Bluefy, then open this label studio inside it to connect over Bluetooth.",
      action: "install-bluefy",
    };
  }

  if (!webBluetoothSupported) {
    return {
      kind: "browser-blocked",
      title: "This browser cannot connect",
      detail: "Open this page in Chrome or Edge to use Web Bluetooth.",
      action: "change-browser",
    };
  }

  if (isPrinting) {
    const progress = Math.min(100, Math.max(0, Math.round(printProgress)));
    return {
      kind: "printing",
      title: progress === 0 ? "Preparing label" : `Sending label — ${progress}%`,
      detail: `Keep ${connectedPrinterName ?? "the printer"} nearby and this page open.`,
      action: null,
      progress,
    };
  }

  if (isConnecting) {
    return {
      kind: "connecting",
      title: "Choose your printer",
      detail: "Select PL70e-BT in the Bluetooth prompt.",
      action: null,
    };
  }

  if (!connectedPrinterName) {
    return {
      kind: "disconnected",
      title: "Preview ready — printer disconnected",
      detail: "Review the thermal preview now. Connect a printer only when you are ready to print.",
      action: "connect",
    };
  }

  return {
    kind: "ready",
    title: `${connectedPrinterName} is ready`,
    detail: "Review the thermal preview and settings, then print.",
    action: "print",
  };
}
