// Start the local INQUEST preview with dependencies kept inside this folder.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const windows = process.platform === "win32";
const virtual = windows ? "Scripts/python.exe" : "bin/python";
const python = resolve(cwd, ".preview-venv", virtual);
function run(file, args) {
  const job = spawnSync(file, args, { cwd, stdio: "inherit" });
  if (job.error) console.error(job.error.message);
  if (job.status !== 0) process.exit(job.status || 1);
}
if (!existsSync(python)) {
  run(
    windows ? "py" : "python3",
    windows ? ["-3", "-m", "venv", ".preview-venv"] : ["-m", "venv", ".preview-venv"],
  );
}
if (
  spawnSync(python, ["-c", "import django, tzdata; assert django.VERSION[:2]==(5,2)"], { cwd }).status !== 0
) {
  run(python, ["-m", "pip", "install", "-r", "preview-requirements.txt"]);
}
run(python, ["-B", "preview.py"]);
