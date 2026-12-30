import * as vscode from "vscode";
import { EditorSlotController } from "./editorSlots";
import { ManagerPanel } from "./managerPanel";
import { PinnedStore } from "./pinnedStore";
import { listAvailableVscodeCommands, runButton } from "./runButton";
import { StatusBarController } from "./statusBar";
import { fetchAvailableTasks, toPinnedTask } from "./taskCatalog";
import { ButtonPatch, displayLabel, MAX_EDITOR_SLOTS, PinnedTask, PinnedTaskButtonsApi } from "./types";

export async function activate(context: vscode.ExtensionContext): Promise<PinnedTaskButtonsApi> {
  const store = new PinnedStore(context);
  const statusBar = new StatusBarController();
  const editorSlots = new EditorSlotController();

  const refreshUi = async (): Promise<void> => {
    const pinned = store.getAll();
    const collapsed = store.isCollapsed();
    statusBar.refresh(pinned, collapsed);
    await editorSlots.refresh(pinned, collapsed);
    await manager.refresh();
  };

  const runById = async (id: string): Promise<boolean> => {
    const pinned = store.getAll().find((task) => task.id === id);
    if (!pinned) {
      void vscode.window.showErrorMessage(vscode.l10n.t('Task "{0}" is no longer available.', id));
      return false;
    }

    const result = await runButton(pinned);
    if (result === "failed") {
      void vscode.window.showErrorMessage(
        vscode.l10n.t('Task "{0}" is no longer available.', displayLabel(pinned))
      );
    }
    return result === "started";
  };

  const manager = new ManagerPanel(context, {
    getButtons: () => store.getAll(),
    isCollapsed: () => store.isCollapsed(),
    addTasks: async (ids) => {
      await store.addTasks(ids, (await fetchAvailableTasks()).map(toPinnedTask));
      await refreshUi();
    },
    addShellButton: async (label, command) => {
      await store.addShellButton(label, command);
      await refreshUi();
    },
    addVscodeCommandButton: async (label, command) => {
      await store.addVscodeCommandButton(label, command);
      await refreshUi();
    },
    updateButton: async (id, patch) => {
      await store.update(id, patch);
      await refreshUi();
    },
    reorderButtons: async (ids) => {
      await store.reorder(ids);
      await refreshUi();
    },
    removeButton: async (id) => {
      await store.unpin(id);
      await refreshUi();
    },
    runButton: async (id) => {
      await runById(id);
    },
    setCollapsed: async (collapsed) => {
      await store.setCollapsed(collapsed);
      await refreshUi();
    },
  });

  const api: PinnedTaskButtonsApi = {
    getPinnedTasks: () => store.getAll(),
    pinTasks: async (ids: string[]) => {
      const available = (await fetchAvailableTasks()).map(toPinnedTask);
      const next = await store.pinByIds(ids, available);
      await refreshUi();
      return next;
    },
    addTasks: async (ids: string[]) => {
      const next = await store.addTasks(ids, (await fetchAvailableTasks()).map(toPinnedTask));
      await refreshUi();
      return next;
    },
    addShellButton: async (label: string, command: string) => {
      const next = await store.addShellButton(label, command);
      await refreshUi();
      return next;
    },
    addVscodeCommandButton: async (label: string, command: string) => {
      const next = await store.addVscodeCommandButton(label, command);
      await refreshUi();
      return next;
    },
    updateButton: async (id: string, patch: ButtonPatch) => {
      const next = await store.update(id, patch);
      await refreshUi();
      return next;
    },
    reorderButtons: async (ids: string[]) => {
      const next = await store.reorder(ids);
      await refreshUi();
      return next;
    },
    unpinTask: async (id: string) => {
      const next = await store.unpin(id);
      await refreshUi();
      return next;
    },
    unpinAll: async () => {
      await store.unpinAll();
      await refreshUi();
    },
    movePinnedTask: async (id: string, direction: -1 | 1) => {
      const next = await store.move(id, direction);
      await refreshUi();
      return next;
    },
    runPinnedTask: runById,
    listAvailableTaskIds: async () => (await fetchAvailableTasks()).map((task) => toPinnedTask(task).id),
    listAvailableVscodeCommands,
    setCollapsed: async (collapsed: boolean) => {
      await store.setCollapsed(collapsed);
      await refreshUi();
    },
    isCollapsed: () => store.isCollapsed(),
  };

  context.subscriptions.push(
    statusBar,
    manager,
    vscode.commands.registerCommand("pinnedTaskButtons.pinTasks", () => pinTasksCommand(api)),
    vscode.commands.registerCommand("pinnedTaskButtons.managePinnedTasks", () => manager.open()),
    vscode.commands.registerCommand("pinnedTaskButtons.openManager", () => manager.open()),
    vscode.commands.registerCommand("pinnedTaskButtons.toggleCollapsed", async () => {
      await api.setCollapsed(!api.isCollapsed());
    }),
    vscode.commands.registerCommand("pinnedTaskButtons.unpinAll", async () => {
      await api.unpinAll();
      void vscode.window.showInformationMessage(vscode.l10n.t("All pinned tasks were removed."));
    }),
    vscode.commands.registerCommand("pinnedTaskButtons.runPinned", async (id?: string) => {
      if (!id) {
        return;
      }
      await runById(id);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("pinnedTaskButtons")) {
        void refreshUi();
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      void refreshUi();
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      const fileName = document.uri.fsPath.replace(/\\/g, "/").toLowerCase();
      if (fileName.endsWith("/tasks.json") || fileName.endsWith("/package.json")) {
        void refreshUi();
      }
    })
  );

  for (let slot = 1; slot <= MAX_EDITOR_SLOTS; slot += 1) {
    const currentSlot = slot;
    context.subscriptions.push(
      vscode.commands.registerCommand(`pinnedTaskButtons.runSlot${currentSlot}`, async () => {
        const pinned = editorSlots.getTaskForSlot(store.getAll(), currentSlot);
        if (!pinned) {
          void vscode.window.showErrorMessage(
            vscode.l10n.t('Task "{0}" is no longer available.', String(currentSlot))
          );
          return;
        }
        await runById(pinned.id);
      })
    );
  }

  await refreshUi();
  return api;
}

export function deactivate(): void {
  // Status bar items are disposed through context subscriptions.
}

async function pinTasksCommand(api: PinnedTaskButtonsApi): Promise<void> {
  const tasks = await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: vscode.l10n.t("Loading tasks..."),
    },
    () => fetchAvailableTasks()
  );

  if (tasks.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t("No tasks were found in this workspace."));
    return;
  }

  const pinnedIds = new Set(api.getPinnedTasks().filter((task) => task.kind === "task").map((task) => task.id));
  const items: Array<vscode.QuickPickItem & { id: string }> = tasks.map((task) => {
    const pinned = toPinnedTask(task);
    return {
      id: pinned.id,
      label: pinned.name,
      description: pinned.source,
      detail: pinned.folderName,
      picked: pinnedIds.has(pinned.id),
    };
  });

  const selected = await vscode.window.showQuickPick(items, {
    canPickMany: true,
    title: vscode.l10n.t("Select tasks to pin"),
    placeHolder: vscode.l10n.t("Select tasks to pin"),
  });

  if (!selected) {
    return;
  }

  const next = await api.pinTasks(selected.map((item) => item.id));
  void vscode.window.showInformationMessage(vscode.l10n.t("Pinned {0} task(s).", String(next.length)));
}

export type { PinnedTask, PinnedTaskButtonsApi };
