import * as vscode from "vscode";
import { listAvailableVscodeCommands } from "./runButton";
import { fetchAvailableTasks, toPinnedTask } from "./taskCatalog";
import { AvailableTaskInfo, ButtonPatch, PinnedTask } from "./types";

export interface ManagerHost {
  getButtons(): PinnedTask[];
  isCollapsed(): boolean;
  addTasks(ids: string[]): Promise<void>;
  addShellButton(label: string, command: string): Promise<void>;
  addVscodeCommandButton(label: string, command: string): Promise<void>;
  updateButton(id: string, patch: ButtonPatch): Promise<void>;
  reorderButtons(ids: string[]): Promise<void>;
  removeButton(id: string): Promise<void>;
  runButton(id: string): Promise<void>;
  setCollapsed(collapsed: boolean): Promise<void>;
}

interface ManagerMessage {
  type: string;
  ids?: string[];
  id?: string;
  patch?: ButtonPatch;
  label?: string;
  command?: string;
  collapsed?: boolean;
}

export class ManagerPanel implements vscode.Disposable {
  private panel: vscode.WebviewPanel | undefined;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly host: ManagerHost
  ) {}

  async open(): Promise<void> {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Active);
      await this.postState();
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      "pinnedTaskButtons.manager",
      vscode.l10n.t("Pinned Task Buttons"),
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, "media")],
      }
    );

    this.panel.webview.html = this.getHtml(this.panel.webview);
    this.panel.webview.onDidReceiveMessage((message: ManagerMessage) => {
      void this.onMessage(message);
    });
    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  async refresh(): Promise<void> {
    if (!this.panel) {
      return;
    }
    await this.postState();
  }

  dispose(): void {
    this.panel?.dispose();
    this.panel = undefined;
  }

  private async onMessage(message: ManagerMessage): Promise<void> {
    switch (message.type) {
      case "ready":
      case "refreshTasks":
        await this.postState();
        return;
      case "addTasks":
        if (message.ids?.length) {
          await this.host.addTasks(message.ids);
        }
        return;
      case "addShell":
        if (message.command?.trim()) {
          await this.host.addShellButton(message.label ?? "", message.command);
        }
        return;
      case "addVscode":
        if (message.command?.trim()) {
          await this.host.addVscodeCommandButton(message.label ?? "", message.command);
        }
        return;
      case "refreshCommands":
        await this.postState();
        return;
      case "update":
        if (message.id && message.patch) {
          await this.host.updateButton(message.id, message.patch);
        }
        return;
      case "reorder":
        if (message.ids) {
          await this.host.reorderButtons(message.ids);
        }
        return;
      case "remove":
        if (message.id) {
          await this.host.removeButton(message.id);
        }
        return;
      case "run":
        if (message.id) {
          await this.host.runButton(message.id);
        }
        return;
      case "setCollapsed":
        await this.host.setCollapsed(Boolean(message.collapsed));
        return;
      default:
        return;
    }
  }

  private async postState(): Promise<void> {
    if (!this.panel) {
      return;
    }

    const buttons = this.host.getButtons();
    const pinnedIds = new Set(buttons.map((button) => button.id));
    const tasks: AvailableTaskInfo[] = (await fetchAvailableTasks()).map((task) => {
      const pinned = toPinnedTask(task);
      return {
        id: pinned.id,
        name: pinned.name,
        source: pinned.source,
        folderName: pinned.folderName,
        pinned: pinnedIds.has(pinned.id),
      };
    });

    await this.panel.webview.postMessage({
      type: "state",
      buttons,
      tasks,
      vscodeCommands: await listAvailableVscodeCommands(),
      collapsed: this.host.isCollapsed(),
      strings: managerStrings(),
    });
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = createNonce();
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "media", "manager", "manager.css")
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "media", "manager", "manager.js")
    );

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src ${webview.cspSource} 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri}" />
  <title>Pinned Task Buttons</title>
</head>
<body>
  <div class="page">
    <header class="header">
      <div>
        <h1 id="title">Pinned Task Buttons</h1>
        <p id="subtitle"></p>
      </div>
    </header>
    <div class="toolbar">
      <button type="button" class="primary" id="addTask"></button>
      <button type="button" id="addShell"></button>
      <button type="button" id="addVscode"></button>
      <label class="toggle">
        <input type="checkbox" id="collapseToggle" />
        <span id="collapseLabel"></span>
      </label>
    </div>
    <section class="panel">
      <div id="empty" class="empty" hidden></div>
      <div id="list" class="list"></div>
    </section>
  </div>

  <div class="overlay" id="taskOverlay">
    <div class="dialog">
      <h2 id="taskTitle"></h2>
      <div id="taskEmpty" class="empty" hidden></div>
      <div id="taskList" class="task-list"></div>
      <div class="form-actions">
        <button type="button" class="primary" id="taskConfirm"></button>
        <button type="button" id="taskCancel"></button>
      </div>
    </div>
  </div>

  <div class="overlay" id="shellOverlay">
    <div class="dialog">
      <h2 id="shellTitle"></h2>
      <div class="shell-form">
        <div class="field">
          <label id="shellLabel"></label>
          <input type="text" id="shellLabelInput" />
        </div>
        <div class="field">
          <label id="shellCommand"></label>
          <textarea id="shellCommandInput" rows="5"></textarea>
          <small id="shellCommandHint"></small>
        </div>
        <div class="form-actions">
          <button type="button" class="primary" id="shellConfirm"></button>
          <button type="button" id="shellCancel"></button>
        </div>
      </div>
    </div>
  </div>

  <div class="overlay" id="vscodeOverlay">
    <div class="dialog">
      <h2 id="vscodeTitle"></h2>
      <div class="shell-form">
        <div class="field">
          <label id="vscodeLabel"></label>
          <input type="text" id="vscodeLabelInput" />
        </div>
        <div class="field">
          <label id="vscodeSearchLabel"></label>
          <input type="text" id="vscodeSearchInput" />
        </div>
        <div id="vscodeEmpty" class="empty" hidden></div>
        <div id="vscodeList" class="task-list"></div>
        <div class="form-actions">
          <button type="button" class="primary" id="vscodeConfirm"></button>
          <button type="button" id="vscodeCancel"></button>
        </div>
      </div>
    </div>
  </div>

  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function managerStrings(): Record<string, string> {
  return {
    title: vscode.l10n.t("Pinned Task Buttons"),
    subtitle: vscode.l10n.t("Add, reorder, and customize the buttons shown on the status bar."),
    addTask: vscode.l10n.t("Add task"),
    addShell: vscode.l10n.t("Add command"),
    addVscode: vscode.l10n.t("Add VS Code command"),
    collapse: vscode.l10n.t("Collapse task buttons"),
    empty: vscode.l10n.t("No buttons yet. Add a task, a command, or a VS Code command to get started."),
    pickTasks: vscode.l10n.t("Select tasks to add"),
    noTasks: vscode.l10n.t("No unused tasks were found in this workspace."),
    cancel: vscode.l10n.t("Cancel"),
    addSelected: vscode.l10n.t("Add selected"),
    label: vscode.l10n.t("Label"),
    command: vscode.l10n.t("Command"),
    commandHint: vscode.l10n.t("Enter one command per line. They run in order."),
    pickVscode: vscode.l10n.t("Select a VS Code command"),
    searchCommands: vscode.l10n.t("Search commands"),
    noCommands: vscode.l10n.t("No matching commands."),
    vscodeBadge: vscode.l10n.t("VS Code"),
    create: vscode.l10n.t("Create"),
    drag: vscode.l10n.t("Drag to reorder"),
    confirmBadge: vscode.l10n.t("Confirm"),
    shellBadge: vscode.l10n.t("Command"),
    taskBadge: vscode.l10n.t("Task"),
    edit: vscode.l10n.t("Edit"),
    run: vscode.l10n.t("Run"),
    remove: vscode.l10n.t("Remove"),
    color: vscode.l10n.t("Color"),
    confirm: vscode.l10n.t("Ask for confirmation before running"),
    confirmMessage: vscode.l10n.t("Confirmation message"),
    confirmPlaceholder: vscode.l10n.t("Optional custom confirmation text"),
    save: vscode.l10n.t("Save"),
    clearColor: vscode.l10n.t("Clear color"),
    useColor: vscode.l10n.t("Use custom color"),
    noCommand: vscode.l10n.t("No command set"),
  };
}

function createNonce(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let value = "";
  for (let i = 0; i < 32; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}
