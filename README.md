# Pinned Task Buttons

Pin tasks from **Tasks: Run Task** and run them with one click.

Pinned Task Buttons works in Visual Studio Code and Cursor. It uses the public VS Code extension API only, so the same package can be published to the Visual Studio Marketplace and Open VSX.

## Screenshots

Pinned tasks, shell commands, and VS Code commands appear as named buttons on the status bar.

![Status bar buttons for pinned tasks and commands](media/screenshots/status-bar.png)

The manager lists every button, with actions to add, edit, run, reorder, or remove them.

![Task Buttons manager with pinned tasks and commands](media/screenshots/manager.png)

Each button can use a custom label, color, and an optional confirmation prompt before it runs.

![Edit a button label, color, confirmation, and command](media/screenshots/edit-button.png)

## Features

- Lists the same tasks as **Tasks: Run Task**, including `tasks.json`, npm scripts, and other task providers.
- Pins selected tasks for the current workspace.
- Adds shell command buttons and VS Code command buttons.
- Shows each pinned item as a named button on the status bar.
- Shows up to 8 pinned items as play icons on the editor title bar.
- Runs the matching task or command when a button is clicked.
- Lets you rename, color, reorder, confirm, or remove buttons from the manager.

Buttons appear on the status bar and the editor title bar, which are the surfaces the public extension API supports for one-click actions.

## Usage

1. Open a folder that defines tasks.
2. Run **Pinned Task Buttons: Pin Tasks** from the Command Palette.
3. Select one or more tasks and confirm.
4. Click a status bar button, or a play icon on the editor title bar, to run that task.

Use **Pinned Task Buttons: Manage Pinned Tasks** to add tasks, shell commands, or VS Code commands, then edit, run, reorder, or remove a button. Use **Pinned Task Buttons: Unpin All Tasks** to clear the workspace pins.

Pinned tasks are stored per workspace. If a pinned task is no longer available, clicking its button shows an error.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `pinnedTaskButtons.showInStatusBar` | `true` | Show named buttons on the status bar. |
| `pinnedTaskButtons.showInEditorTitle` | `true` | Show play icons on the editor title bar. |
| `pinnedTaskButtons.maxEditorButtons` | `8` | Maximum editor title buttons, from 1 to 8. Extra pins stay on the status bar. |
| `pinnedTaskButtons.statusBarAlignment` | `left` | Place status bar buttons on the left or right. |

Editor title buttons are icon-only. Hover a play icon to see its slot title. The status bar shows the task name.

## Local development

```bash
npm install
npm run compile
```

Press F5 to open an Extension Development Host. Then package a local VSIX:

```bash
npm run package
```

Install the generated `.vsix` with **Extensions: Install from VSIX...**.

## Marketplace notes

This repository is prepared for a later free release:

- Visual Studio Code installs from the Visual Studio Marketplace.
- Cursor installs from Open VSX.

Publishing accounts and tokens are out of scope for the current development step. The `publisher` value `taskbuttons` is a development placeholder and should be replaced with the final publisher ID before release.

## License

MIT
