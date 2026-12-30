import * as fs from "fs";
import * as path from "path";
import { runTests } from "@vscode/test-electron";

function firstExisting(paths: Array<string | undefined>): string | undefined {
  return paths.find((candidate) => Boolean(candidate && fs.existsSync(candidate)));
}

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, "../../");
  const extensionTestsPath = path.resolve(__dirname, "./suite/index");
  const workspacePath = path.resolve(__dirname, "../../fixtures/sample-workspace");
  const localAppData = process.env.LOCALAPPDATA;

  const vscodeExecutablePath = firstExisting([
    process.env.VSCODE_TEST_EXECUTABLE,
    process.env.CURSOR_TEST_EXECUTABLE,
    localAppData ? path.join(localAppData, "Programs", "Microsoft VS Code", "Code.exe") : undefined,
    localAppData ? path.join(localAppData, "Programs", "cursor", "Cursor.exe") : undefined,
  ]);

  await runTests({
    vscodeExecutablePath,
    extensionDevelopmentPath,
    extensionTestsPath,
    launchArgs: [workspacePath, "--disable-extensions"],
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
