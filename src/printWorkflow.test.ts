import { describe, expect, it } from "vitest";
import { getPrintWorkflowState } from "./printWorkflow";

const baseInput = {
  connectedPrinterName: null,
  isConnecting: false,
  isPrinting: false,
  webBluetoothSupported: true,
  iosNeedsBluefy: false,
};

describe("getPrintWorkflowState", () => {
  it("directs a disconnected user to connect", () => {
    expect(getPrintWorkflowState(baseInput)).toMatchObject({
      kind: "disconnected",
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
      }),
    ).toMatchObject({ kind: "printing", action: null });
  });
});
