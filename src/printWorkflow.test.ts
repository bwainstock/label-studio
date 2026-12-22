import { describe, expect, it } from "vitest";
import {
  getPrintWorkflowState,
  printProgressPercent,
} from "./printWorkflow";

const baseInput = {
  connectedPrinterName: null,
  isConnecting: false,
  isPrinting: false,
  printProgress: 0,
  webBluetoothSupported: true,
  iosNeedsBluefy: false,
};

describe("getPrintWorkflowState", () => {
  it("keeps the preview available while directing a disconnected user to connect", () => {
    expect(getPrintWorkflowState(baseInput)).toEqual({
      kind: "disconnected",
      title: "Preview ready — printer disconnected",
      detail: "Review the thermal preview now. Connect a printer only when you are ready to print.",
      action: "connect",
    });
  });

  it("makes a connected printer ready to print", () => {
    expect(
      getPrintWorkflowState({
        ...baseInput,
        connectedPrinterName: "PL70e-BT",
      }),
    ).toEqual({
      kind: "ready",
      title: "PL70e-BT is ready",
      detail: "Review the thermal preview and settings, then print.",
      action: "print",
    });
  });

  it("explains the next browser action when printing is blocked", () => {
    expect(
      getPrintWorkflowState({
        ...baseInput,
        webBluetoothSupported: false,
      }),
    ).toMatchObject({
      kind: "browser-blocked",
      action: "change-browser",
    });
    expect(
      getPrintWorkflowState({
        ...baseInput,
        iosNeedsBluefy: true,
      }),
    ).toMatchObject({
      kind: "browser-blocked",
      action: "install-bluefy",
    });
  });

  it("keeps in-progress states non-actionable", () => {
    expect(
      getPrintWorkflowState({
        ...baseInput,
        connectedPrinterName: "PL70e-BT",
        isConnecting: true,
      }),
    ).toMatchObject({ kind: "connecting", action: null });
    expect(
      getPrintWorkflowState({
        ...baseInput,
        connectedPrinterName: "PL70e-BT",
        isPrinting: true,
        printProgress: 47,
      }),
    ).toMatchObject({
      kind: "printing",
      title: "Sending label — 47%",
      action: null,
      progress: 47,
    });
  });
});

describe("print progress", () => {
  it("converts byte progress to a bounded percentage", () => {
    expect(printProgressPercent(0, 0)).toBe(0);
    expect(printProgressPercent(500, 1000)).toBe(50);
    expect(printProgressPercent(1200, 1000)).toBe(100);
    expect(printProgressPercent(-100, 1000)).toBe(0);
  });
});
