import * as vscode from "vscode";
import { runPinnedTask } from "./taskCatalog";
import { displayLabel, PinnedTask, shellCommands } from "./types";

export type RunResult = "started" | "cancelled" | "failed";

export async function runButton(button: PinnedTask): Promise<RunResult> {
  if (button.confirm) {
    const accepted = await confirmRun(button);
    if (!accepted) {
      return "cancelled";
    }
  }

  let started = false;
  if (button.kind === "shell") {
    started = await runShellCommands(button);
  } else if (button.kind === "vscode") {
    started = await runVscodeCommand(button);
  } else {
    started = await runPinnedTask(button);
  }

  return started ? "started" : "failed";
}

async function confirmRun(button: PinnedTask): Promise<boolean> {
  const label = displayLabel(button);
  const message =
    button.confirmMessage?.trim() || vscode.l10n.t('Are you sure you want to run "{0}"?', label);
  const runLabel = vscode.l10n.t("Run");
  const choice = await vscode.window.showWarningMessage(message, { modal: true }, runLabel);
  return choice === runLabel;
}

async function runShellCommands(button: PinnedTask): Promise<boolean> {
  const commands = shellCommands(button);
  if (commands.length === 0) {
    return false;
  }

  for (const command of commands) {
    const ok = await runShellCommand(displayLabel(button), command);
    if (!ok) {
      return false;
    }
  }
  return true;
}

async function runShellCommand(label: string, command: string): Promise<boolean> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  const scope = folder ?? vscode.TaskScope.Workspace;
  const task = new vscode.Task(
    { type: "shell", command },
    scope,
    label,
    "Pinned Task Buttons",
    new vscode.ShellExecution(command, folder ? { cwd: folder.uri.fsPath } : undefined)
  );

  try {
    const execution = await vscode.tasks.executeTask(task);
    return waitForTask(execution);
  } catch {
    return false;
  }
}

function waitForTask(execution: vscode.TaskExecution): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      processSub.dispose();
      taskSub.dispose();
      resolve(ok);
    };

    const processSub = vscode.tasks.onDidEndTaskProcess((event) => {
      if (event.execution === execution) {
        finish((event.exitCode ?? 0) === 0);
      }
    });
    const taskSub = vscode.tasks.onDidEndTask((event) => {
      if (event.execution === execution) {
        setTimeout(() => finish(true), 100);
      }
    });
  });
}

async function runVscodeCommand(button: PinnedTask): Promise<boolean> {
  const command = button.command?.trim();
  if (!command) {
    return false;
  }

  const available = await vscode.commands.getCommands(true);
  if (!available.includes(command)) {
    return false;
  }

  try {
    await vscode.commands.executeCommand(command);
    return true;
  } catch {
    return false;
  }
}

export async function listAvailableVscodeCommands(): Promise<string[]> {
  const commands = await vscode.commands.getCommands(true);
  return commands.filter((command) => !command.startsWith("_")).sort((a, b) => a.localeCompare(b));
}
