import * as vscode from "vscode";
import {
  ButtonPatch,
  createShellButton,
  createVscodeCommandButton,
  normalizeColor,
  normalizePinnedTask,
  PinnedTask,
  splitCommands,
} from "./types";

const STORAGE_KEY = "pinnedTaskButtons.pinned";
const COLLAPSED_KEY = "pinnedTaskButtons.collapsed";

export class PinnedStore {
  constructor(private readonly context: vscode.ExtensionContext) {}

  getAll(): PinnedTask[] {
    const raw = this.context.workspaceState.get<Array<Partial<PinnedTask> & Pick<PinnedTask, "id" | "name">>>(
      STORAGE_KEY,
      []
    );
    return raw
      .filter((item): item is Partial<PinnedTask> & Pick<PinnedTask, "id" | "name"> => Boolean(item?.id && item?.name))
      .map((item) => normalizePinnedTask(item));
  }

  async setAll(tasks: PinnedTask[]): Promise<void> {
    await this.context.workspaceState.update(
      STORAGE_KEY,
      tasks.map((task) => normalizePinnedTask(task))
    );
  }

  isCollapsed(): boolean {
    return this.context.workspaceState.get<boolean>(COLLAPSED_KEY, false);
  }

  async setCollapsed(collapsed: boolean): Promise<void> {
    await this.context.workspaceState.update(COLLAPSED_KEY, collapsed);
  }

  async pinByIds(ids: string[], available: PinnedTask[]): Promise<PinnedTask[]> {
    const existing = this.getAll();
    const existingById = new Map(existing.map((task) => [task.id, task]));
    const availableById = new Map(available.map((task) => [task.id, normalizePinnedTask(task)]));
    const selectedTasks = ids
      .map((id) => {
        const fresh = availableById.get(id);
        if (!fresh) {
          return undefined;
        }
        return mergePreservedFields(fresh, existingById.get(id));
      })
      .filter((task): task is PinnedTask => Boolean(task));
    const extraButtons = existing.filter((task) => task.kind !== "task");
    const next = [...selectedTasks, ...extraButtons];
    await this.setAll(next);
    return next;
  }

  async addTasks(ids: string[], available: PinnedTask[]): Promise<PinnedTask[]> {
    const current = this.getAll();
    const existingIds = new Set(current.map((task) => task.id));
    const availableById = new Map(available.map((task) => [task.id, normalizePinnedTask(task)]));
    const additions = ids
      .filter((id) => !existingIds.has(id))
      .map((id) => availableById.get(id))
      .filter((task): task is PinnedTask => Boolean(task));
    const next = [...current, ...additions];
    await this.setAll(next);
    return next;
  }

  async addShellButton(label: string, command: string): Promise<PinnedTask[]> {
    const next = [...this.getAll(), createShellButton(label, command)];
    await this.setAll(next);
    return next;
  }

  async addVscodeCommandButton(label: string, command: string): Promise<PinnedTask[]> {
    const next = [...this.getAll(), createVscodeCommandButton(label, command)];
    await this.setAll(next);
    return next;
  }

  async update(id: string, patch: ButtonPatch): Promise<PinnedTask[]> {
    const next = this.getAll().map((task) => {
      if (task.id !== id) {
        return task;
      }
      return applyPatch(task, patch);
    });
    await this.setAll(next);
    return next;
  }

  async reorder(ids: string[]): Promise<PinnedTask[]> {
    const current = this.getAll();
    const byId = new Map(current.map((task) => [task.id, task]));
    const seen = new Set<string>();
    const next: PinnedTask[] = [];

    for (const id of ids) {
      const task = byId.get(id);
      if (task && !seen.has(id)) {
        next.push(task);
        seen.add(id);
      }
    }

    for (const task of current) {
      if (!seen.has(task.id)) {
        next.push(task);
      }
    }

    await this.setAll(next);
    return next;
  }

  async unpin(id: string): Promise<PinnedTask[]> {
    const next = this.getAll().filter((task) => task.id !== id);
    await this.setAll(next);
    return next;
  }

  async unpinAll(): Promise<void> {
    await this.setAll([]);
  }

  async move(id: string, direction: -1 | 1): Promise<PinnedTask[]> {
    const tasks = [...this.getAll()];
    const index = tasks.findIndex((task) => task.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= tasks.length) {
      return tasks;
    }
    const [item] = tasks.splice(index, 1);
    tasks.splice(target, 0, item);
    await this.setAll(tasks);
    return tasks;
  }
}

function mergePreservedFields(fresh: PinnedTask, previous: PinnedTask | undefined): PinnedTask {
  if (!previous) {
    return fresh;
  }
  return normalizePinnedTask({
    ...fresh,
    label: previous.label,
    color: previous.color,
    confirm: previous.confirm,
    confirmMessage: previous.confirmMessage,
  });
}

function applyPatch(task: PinnedTask, patch: ButtonPatch): PinnedTask {
  const next: PinnedTask = { ...task };

  if (patch.label !== undefined) {
    next.label = patch.label.trim() || task.name;
  }
  if (patch.name !== undefined && patch.name.trim()) {
    next.name = patch.name.trim();
  }
  if (patch.color !== undefined) {
    next.color = normalizeColor(patch.color);
  }
  if (patch.confirm !== undefined) {
    next.confirm = Boolean(patch.confirm);
  }
  if (patch.confirmMessage !== undefined) {
    const message = patch.confirmMessage?.trim();
    next.confirmMessage = message || undefined;
  }
  if (task.kind === "shell" && (patch.command !== undefined || patch.commands !== undefined)) {
    const commands = splitCommands(patch.commands?.length ? patch.commands : patch.command);
    next.commands = commands;
    next.command = commands.join("\n") || undefined;
  }
  if (task.kind === "vscode" && patch.command !== undefined) {
    next.command = patch.command.trim() || undefined;
    next.commands = next.command ? [next.command] : undefined;
  }

  return normalizePinnedTask(next);
}
