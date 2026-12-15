import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const pdfSource = fileURLToPath(new URL("../node_modules/pdfjs-dist/", import.meta.url));
const pdfAssets = fileURLToPath(new URL("../public/pdfjs/", import.meta.url));
mkdirSync(pdfAssets, { recursive: true });
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  copyFileSync(join(pdfSource, "build", file), join(pdfAssets, file));
}
copyFileSync(join(pdfSource, "LICENSE"), join(pdfAssets, "LICENSE.txt"));
for (const dir of ["cmaps", "iccs", "standard_fonts", "wasm"]) {
  cpSync(join(pdfSource, dir), join(pdfAssets, dir), { recursive: true });
}
const managedLinux = readExecutionProfile() === "managed-linux";

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(managedLinux
  ? "../node_modules/vite/bin/vite.js"
  : "../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command,
  ...(!managedLinux && command === "dev" ? ["--port", "5173"] : []), ...args];
await import(cli.href);
