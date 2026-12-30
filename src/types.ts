export const MAX_EDITOR_SLOTS = 8;

export type ButtonKind = "task" | "shell" | "vscode";

export interface PinnedTask {
  id: string;
  name: string;
  source: string;
  type: string;
  folderKey: string;
  folderName: string;
  kind: ButtonKind;
  label: string;
  color?: string;
  confirm: boolean;
  confirmMessage?: string;
  command?: string;
  commands?: string[];
}

export interface ButtonPatch {
  label?: string;
  color?: string | null;
  confirm?: boolean;
  confirmMessage?: string | null;
  command?: string;
  commands?: string[];
  name?: string;
}

export interface AvailableTaskInfo {
  id: string;
  name: string;
  source: string;
  folderName: string;
  pinned: boolean;
}

export interface PinnedTaskButtonsApi {
  getPinnedTasks(): PinnedTask[];
  pinTasks(ids: string[]): Promise<PinnedTask[]>;
  addTasks(ids: string[]): Promise<PinnedTask[]>;
  addShellButton(label: string, command: string): Promise<PinnedTask[]>;
  addVscodeCommandButton(label: string, command: string): Promise<PinnedTask[]>;
  updateButton(id: string, patch: ButtonPatch): Promise<PinnedTask[]>;
  reorderButtons(ids: string[]): Promise<PinnedTask[]>;
  unpinTask(id: string): Promise<PinnedTask[]>;
  unpinAll(): Promise<void>;
  movePinnedTask(id: string, direction: -1 | 1): Promise<PinnedTask[]>;
  runPinnedTask(id: string): Promise<boolean>;
  listAvailableTaskIds(): Promise<string[]>;
  listAvailableVscodeCommands(): Promise<string[]>;
  setCollapsed(collapsed: boolean): Promise<void>;
  isCollapsed(): boolean;
}

export function displayLabel(button: PinnedTask): string {
  const label = button.label?.trim();
  return label || button.name;
}

export function normalizeColor(value: string | undefined | null): string | undefined {
  if (!value) {
    return undefined;
  }
  const color = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) {
    return color.toLowerCase();
  }
  return undefined;
}

export function splitCommands(value: string | string[] | undefined): string[] {
  const lines = Array.isArray(value) ? value : String(value ?? "").split(/\r?\n/);
  return lines.map((line) => line.trim()).filter(Boolean);
}

export function shellCommands(button: PinnedTask): string[] {
  if (button.commands?.length) {
    return splitCommands(button.commands);
  }
  return splitCommands(button.command);
}

export function normalizePinnedTask(raw: Partial<PinnedTask> & Pick<PinnedTask, "id" | "name">): PinnedTask {
  const kind: ButtonKind = raw.kind === "shell" || raw.kind === "vscode" ? raw.kind : "task";
  const fallbackName = kind === "shell" ? "Command" : kind === "vscode" ? "VS Code Command" : "Task";
  const name = String(raw.name ?? "").trim() || fallbackName;
  const label = String(raw.label ?? "").trim() || name;
  const confirmMessage = String(raw.confirmMessage ?? "").trim();
  const commands =
    kind === "shell"
      ? splitCommands(raw.commands?.length ? raw.commands : raw.command)
      : kind === "vscode"
        ? splitCommands(raw.command).slice(0, 1)
        : [];
  const command = kind === "shell" ? commands.join("\n") : commands[0];

  return {
    id: raw.id,
    name,
    source: raw.source ?? (kind === "task" ? "" : kind),
    type: raw.type ?? (kind === "task" ? "" : kind),
    folderKey: raw.folderKey ?? (kind === "task" ? "workspace" : kind),
    folderName: raw.folderName ?? (kind === "shell" ? "Shell" : kind === "vscode" ? "VS Code" : "Workspace"),
    kind,
    label,
    color: normalizeColor(raw.color),
    confirm: Boolean(raw.confirm),
    confirmMessage: confirmMessage || undefined,
    command: command || undefined,
    commands: commands.length > 0 ? commands : undefined,
  };
}

export function createShellButton(label: string, command: string | string[]): PinnedTask {
  const commands = splitCommands(command);
  const trimmedLabel = label.trim() || commands[0] || "Command";
  const id = `shell|${Date.now()}|${Math.random().toString(36).slice(2, 10)}`;
  return normalizePinnedTask({
    id,
    name: trimmedLabel,
    source: "shell",
    type: "shell",
    folderKey: "shell",
    folderName: "Shell",
    kind: "shell",
    label: trimmedLabel,
    command: commands.join("\n"),
    commands,
    confirm: false,
  });
}

export function createVscodeCommandButton(label: string, command: string): PinnedTask {
  const commandId = command.trim();
  const trimmedLabel = label.trim() || commandId || "VS Code Command";
  const id = `vscode|${Date.now()}|${Math.random().toString(36).slice(2, 10)}`;
  return normalizePinnedTask({
    id,
    name: trimmedLabel,
    source: "vscode",
    type: "vscode",
    folderKey: "vscode",
    folderName: "VS Code",
    kind: "vscode",
    label: trimmedLabel,
    command: commandId,
    commands: commandId ? [commandId] : [],
    confirm: false,
  });
}
