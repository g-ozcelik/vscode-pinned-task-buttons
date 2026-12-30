import * as vscode from "vscode";
import { normalizePinnedTask, PinnedTask } from "./types";

export function folderKeyForTask(task: vscode.Task): string {
  const scope = task.scope;
  if (scope && typeof scope === "object" && "uri" in scope) {
    return scope.uri.toString();
  }
  if (scope === vscode.TaskScope.Global) {
    return "global";
  }
  return "workspace";
}

export function folderNameForTask(task: vscode.Task): string {
  const scope = task.scope;
  if (scope && typeof scope === "object" && "name" in scope) {
    return scope.name;
  }
  return vscode.l10n.t("Workspace");
}

export function taskId(task: vscode.Task): string {
  return [folderKeyForTask(task), task.source, task.definition.type ?? "", task.name].join("|");
}

export function toPinnedTask(task: vscode.Task): PinnedTask {
  return normalizePinnedTask({
    id: taskId(task),
    name: task.name,
    source: task.source,
    type: String(task.definition.type ?? ""),
    folderKey: folderKeyForTask(task),
    folderName: folderNameForTask(task),
    kind: "task",
    label: task.name,
    confirm: false,
  });
}

export function matchesPinnedTask(task: vscode.Task, pinned: PinnedTask): boolean {
  return taskId(task) === pinned.id;
}

export async function fetchAvailableTasks(): Promise<vscode.Task[]> {
  const tasks = await vscode.tasks.fetchTasks();
  const unique = new Map<string, vscode.Task>();
  for (const task of tasks) {
    unique.set(taskId(task), task);
  }
  return [...unique.values()].sort((a, b) => {
    const folder = folderNameForTask(a).localeCompare(folderNameForTask(b));
    if (folder !== 0) {
      return folder;
    }
    return a.name.localeCompare(b.name);
  });
}

export async function findTask(pinned: PinnedTask): Promise<vscode.Task | undefined> {
  const tasks = await fetchAvailableTasks();
  return tasks.find((task) => matchesPinnedTask(task, pinned));
}

export async function runPinnedTask(pinned: PinnedTask): Promise<boolean> {
  const task = await findTask(pinned);
  if (task) {
    try {
      await vscode.tasks.executeTask(task);
      return true;
    } catch {
      // Fall through to the built-in Run Task command.
    }
  }

  try {
    await vscode.commands.executeCommand("workbench.action.tasks.runTask", pinned.name);
    return Boolean(task);
  } catch {
    return false;
  }
}
