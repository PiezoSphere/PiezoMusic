// Runs the compile bridge (tools/music/lib/compile-bridge.mjs) with the vendored `tsx`.
// This module itself is plain Node ESM: only the bridge touches Walzer's TypeScript.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { VENDOR, vendorInstalled } from "./paths.mjs";

const BRIDGE = join(VENDOR, "..", "..", "tools", "music", "lib", "compile-bridge.mjs");
const TSX = join(VENDOR, "node_modules", ".bin", "tsx");

/**
 * Compiles a song in the vendored tree.
 *
 * @returns {{ok: boolean, error?: string} & Record<string, any>}
 *   `ok: false` with `error` when the vendored tree is not installed or the song does not
 *   compile; otherwise the bridge's report (score shape, assets, warnings, missing samples).
 */
export function compileReport(songFile) {
  if (!vendorInstalled())
    return {
      ok: false,
      error:
        "the vendored tree is not installed: run `npm ci` in vendor/walzer (see vendor/walzer/VENDOR.md)",
    };
  const result = spawnSync(TSX, [BRIDGE, songFile], {
    cwd: VENDOR,
    encoding: "utf8",
    // Songs are a few kB and the report is smaller than a render: 2 minutes is generous.
    timeout: 120_000,
    env: { ...process.env, NODE_OPTIONS: "" },
  });
  const stdout = (result.stdout ?? "").trim();
  const line = stdout.split("\n").filter(Boolean).at(-1);
  if (!line)
    return {
      ok: false,
      error:
        `the compile bridge printed nothing (exit ${result.status}): ` +
        `${(result.stderr ?? "").trim().split("\n").slice(-4).join(" | ")}`,
    };
  try {
    return JSON.parse(line);
  } catch {
    return {
      ok: false,
      error: `the compile bridge printed no report: ${line.slice(0, 400)}`,
    };
  }
}
