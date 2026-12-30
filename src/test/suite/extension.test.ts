import * as assert from "assert";
import * as vscode from "vscode";
import { PinnedTaskButtonsApi } from "../../extension";

suite("Pinned Task Buttons", () => {
  let api: PinnedTaskButtonsApi;

  suiteSetup(async () => {
    const extension = vscode.extensions.getExtension("taskbuttons.pinned-task-buttons");
    assert.ok(extension, "Extension should be installed in the test host.");
    api = (await extension.activate()) as PinnedTaskButtonsApi;
    await api.unpinAll();
    await api.setCollapsed(false);
  });

  setup(async () => {
    await api.unpinAll();
    await api.setCollapsed(false);
  });

  test("lists tasks from tasks.json and npm scripts", async () => {
    const ids = await api.listAvailableTaskIds();
    assert.ok(
      ids.some((id) => id.endsWith("|hello-task")),
      `Expected hello-task in ${ids.join(", ")}`
    );
    assert.ok(
      ids.some((id) => id.toLowerCase().includes("sample")),
      `Expected npm sample script in ${ids.join(", ")}`
    );
  });

  test("pins, runs, and unpins a tasks.json task", async () => {
    const ids = await api.listAvailableTaskIds();
    const helloId = ids.find((id) => id.endsWith("|hello-task"));
    assert.ok(helloId);

    const pinned = await api.pinTasks([helloId]);
    assert.strictEqual(pinned.length, 1);
    assert.strictEqual(api.getPinnedTasks()[0]?.name, "hello-task");
    assert.strictEqual(api.getPinnedTasks()[0]?.kind, "task");

    const started = await api.runPinnedTask(helloId);
    assert.strictEqual(started, true);

    await api.unpinTask(helloId);
    assert.strictEqual(api.getPinnedTasks().length, 0);
  });

  test("reports a missing pinned task", async () => {
    const started = await api.runPinnedTask("missing|workspace|shell|gone");
    assert.strictEqual(started, false);
  });

  test("adds a shell command button and stores confirmation settings", async () => {
    const added = await api.addShellButton("Echo", "echo pinned-task-buttons-shell");
    assert.strictEqual(added.length, 1);
    const button = added[0];
    assert.ok(button);
    assert.strictEqual(button.kind, "shell");
    assert.strictEqual(button.command, "echo pinned-task-buttons-shell");
    assert.strictEqual(button.label, "Echo");

    const started = await api.runPinnedTask(button.id);
    assert.strictEqual(started, true);

    const updated = await api.updateButton(button.id, {
      label: "Deploy",
      color: "#ff8800",
      confirm: true,
      confirmMessage: "Run deploy?",
    });
    const stored = updated.find((item) => item.id === button.id);
    assert.ok(stored);
    assert.strictEqual(stored.label, "Deploy");
    assert.strictEqual(stored.color, "#ff8800");
    assert.strictEqual(stored.confirm, true);
    assert.strictEqual(stored.confirmMessage, "Run deploy?");
  });

  test("adds tasks without replacing existing buttons and reorders them", async () => {
    const ids = await api.listAvailableTaskIds();
    const helloId = ids.find((id) => id.endsWith("|hello-task"));
    const secondId = ids.find((id) => id.endsWith("|second-task"));
    assert.ok(helloId);
    assert.ok(secondId);

    await api.addTasks([helloId]);
    await api.addShellButton("Echo", "echo reorder");
    const afterSecond = await api.addTasks([secondId]);
    assert.strictEqual(afterSecond.length, 3);
    assert.strictEqual(afterSecond[0]?.id, helloId);
    assert.strictEqual(afterSecond[2]?.id, secondId);

    const reordered = await api.reorderButtons([secondId, afterSecond[1].id, helloId]);
    assert.deepStrictEqual(
      reordered.map((item) => item.id),
      [secondId, afterSecond[1].id, helloId]
    );
  });

  test("stores collapsed state", async () => {
    assert.strictEqual(api.isCollapsed(), false);
    await api.setCollapsed(true);
    assert.strictEqual(api.isCollapsed(), true);
    await api.setCollapsed(false);
    assert.strictEqual(api.isCollapsed(), false);
  });

  test("opens the manager command", async () => {
    await vscode.commands.executeCommand("pinnedTaskButtons.openManager");
    await vscode.commands.executeCommand("pinnedTaskButtons.managePinnedTasks");
  });

  test("runs multiple shell commands in order", async () => {
    const added = await api.addShellButton("Sequence", "echo first-step\necho second-step");
    const button = added[0];
    assert.ok(button);
    assert.strictEqual(button.kind, "shell");
    assert.deepStrictEqual(button.commands, ["echo first-step", "echo second-step"]);

    const started = await api.runPinnedTask(button.id);
    assert.strictEqual(started, true);
  });

  test("adds and runs a VS Code command button", async () => {
    const commands = await api.listAvailableVscodeCommands();
    assert.ok(commands.includes("pinnedTaskButtons.toggleCollapsed"));

    const added = await api.addVscodeCommandButton("Toggle", "pinnedTaskButtons.toggleCollapsed");
    const button = added[0];
    assert.ok(button);
    assert.strictEqual(button.kind, "vscode");
    assert.strictEqual(button.command, "pinnedTaskButtons.toggleCollapsed");

    const started = await api.runPinnedTask(button.id);
    assert.strictEqual(started, true);
    assert.strictEqual(api.isCollapsed(), true);
  });
});
