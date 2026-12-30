import * as vscode from "vscode";
import { displayLabel, PinnedTask } from "./types";

const LEFT_PANEL_PRIORITY = 48;
const RIGHT_PANEL_PRIORITY = 1000;

export class StatusBarController implements vscode.Disposable {
  private items: vscode.StatusBarItem[] = [];

  refresh(pinned: PinnedTask[], collapsed: boolean): void {
    this.disposeItems();

    const config = vscode.workspace.getConfiguration("pinnedTaskButtons");
    if (!config.get<boolean>("showInStatusBar", true)) {
      return;
    }

    const alignment =
      config.get<string>("statusBarAlignment", "left") === "right"
        ? vscode.StatusBarAlignment.Right
        : vscode.StatusBarAlignment.Left;
    const basePriority =
      alignment === vscode.StatusBarAlignment.Left ? LEFT_PANEL_PRIORITY : RIGHT_PANEL_PRIORITY;

    if (pinned.length > 0) {
      const toggle = vscode.window.createStatusBarItem("pinnedTaskButtons.collapse", alignment, basePriority);
      toggle.name = "Pinned Task Buttons: Toggle";
      toggle.text = collapsed ? "Tasks<>" : "$(chevron-down) Tasks";
      toggle.tooltip = collapsed
        ? vscode.l10n.t("Expand task buttons")
        : vscode.l10n.t("Collapse task buttons");
      toggle.command = {
        command: "pinnedTaskButtons.toggleCollapsed",
        title: toggle.tooltip,
      };
      toggle.show();
      this.items.push(toggle);
    }

    if (collapsed || pinned.length === 0) {
      return;
    }

    this.items.push(this.createBracketItem("pinnedTaskButtons.bracket.start", alignment, basePriority - 1, "<"));

    const settings = vscode.window.createStatusBarItem("pinnedTaskButtons.settings", alignment, basePriority - 2);
    settings.name = "Pinned Task Buttons: Settings";
    settings.text = "$(gear)";
    settings.tooltip = vscode.l10n.t("Open Pinned Task Buttons manager");
    settings.command = {
      command: "pinnedTaskButtons.openManager",
      title: settings.tooltip,
    };
    settings.show();
    this.items.push(settings);

    pinned.forEach((task, index) => {
      const label = displayLabel(task);
      const item = vscode.window.createStatusBarItem(
        `pinnedTaskButtons.pinned.${index}`,
        alignment,
        basePriority - 3 - index
      );
      item.name = `Pinned Task Buttons: ${label}`;
      item.text = `$(play) ${label}`;
      if (task.color) {
        item.color = task.color;
      }
      item.tooltip = tooltipFor(task);
      item.command = {
        command: "pinnedTaskButtons.runPinned",
        title: vscode.l10n.t("Run task {0}", label),
        arguments: [task.id],
      };
      item.show();
      this.items.push(item);
    });

    this.items.push(
      this.createBracketItem(
        "pinnedTaskButtons.bracket.end",
        alignment,
        basePriority - 3 - pinned.length,
        ">"
      )
    );
  }

  private createBracketItem(
    id: string,
    alignment: vscode.StatusBarAlignment,
    priority: number,
    text: string
  ): vscode.StatusBarItem {
    const item = vscode.window.createStatusBarItem(id, alignment, priority);
    item.name = `Pinned Task Buttons: ${text}`;
    item.text = text;
    item.show();
    return item;
  }

  dispose(): void {
    this.disposeItems();
  }

  private disposeItems(): void {
    for (const item of this.items) {
      item.dispose();
    }
    this.items = [];
  }
}

function tooltipFor(task: PinnedTask): string {
  const label = displayLabel(task);
  if (task.kind === "shell") {
    return [
      vscode.l10n.t("Run command {0}", label),
      vscode.l10n.t("Command: {0}", task.command ?? ""),
    ].join("\n");
  }

  if (task.kind === "vscode") {
    return [
      vscode.l10n.t("Run VS Code command {0}", label),
      vscode.l10n.t("Command: {0}", task.command ?? ""),
    ].join("\n");
  }

  return [
    vscode.l10n.t("Run task {0}", label),
    vscode.l10n.t("Source: {0}", task.source),
    vscode.l10n.t("Folder: {0}", task.folderName),
  ].join("\n");
}
