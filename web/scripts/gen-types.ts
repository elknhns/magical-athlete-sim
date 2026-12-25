/**
 * Generates src/lib/gen from the Go types the server sends:
 *
 *   pnpm gen
 *
 * Needs Go. tygo writes a Go string type as plain `string`; this turns each
 * one that has constants into a union of their values, so that TypeScript
 * notices a missing or misspelled one.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../..");
const out = join(root, "web/src/lib/gen");

execFileSync("go", ["run", "github.com/gzuidhof/tygo@v0.2.21", "generate"], { cwd: join(root, "server"), stdio: "inherit" });

for (const file of readdirSync(out)) {
  let src = readFileSync(join(out, file), "utf8");
  for (const [line, type] of src.matchAll(/^export type (\w+) = string;$/gm)) {
    const names: string[] = [];
    src = src.replace(new RegExp(`^export const (\\w+): ${type} = `, "gm"), (_, name) => {
      names.push(name);
      return `export const ${name} = `;
    });
    if (names.length) src = src.replace(line, `export type ${type} =\n${names.map((n) => `  | typeof ${n}`).join("\n")};`);
  }
  writeFileSync(join(out, file), src);
}
