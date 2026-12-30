import * as vscode from "vscode";
import { MAX_EDITOR_SLOTS, PinnedTask } from "./types";

export class EditorSlotController {
  async refresh(pinned: PinnedTask[], collapsed: boolean): Promise<void> {
    const config = vscode.workspace.getConfiguration("pinnedTaskButtons");
    const show = config.get<boolean>("showInEditorTitle", true) && !collapsed;
    const maxButtons = clampSlotCount(config.get<number>("maxEditorButtons", MAX_EDITOR_SLOTS));

    await vscode.commands.executeCommand("setContext", "pinnedTaskButtons.showEditorTitle", show);

    for (let slot = 1; slot <= MAX_EDITOR_SLOTS; slot += 1) {
      const visible = show && slot <= maxButtons && slot <= pinned.length;
      await vscode.commands.executeCommand("setContext", `pinnedTaskButtons.slot${slot}Visible`, visible);
    }
  }

  getTaskForSlot(pinned: PinnedTask[], slot: number): PinnedTask | undefined {
    return pinned[slot - 1];
  }
}

function clampSlotCount(value: number): number {
  if (!Number.isFinite(value)) {
    return MAX_EDITOR_SLOTS;
  }
  return Math.min(MAX_EDITOR_SLOTS, Math.max(1, Math.floor(value)));
}
