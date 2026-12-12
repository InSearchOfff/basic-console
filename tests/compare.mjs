import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { dialogs } from "./dialogs.mjs";

const [reference, listing] = process.argv.slice(2);
const cli = fileURLToPath(new URL("../build/basic.mjs", import.meta.url));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function transcript(command, args, input) {
  const run = spawnSync(command, args, { input, timeout: 10_000, maxBuffer: 1024 * 1024 });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, run.stderr.toString() || `Код завершения ${run.status}`);
  assert.equal(run.stderr.length, 0, run.stderr.toString());
  // Windows и Unix могут использовать разные переводы строк.
  return Buffer.from(run.stdout.toString("utf8").replace(/\r\n/g, "\n"));
}

try {
  assert.ok(reference && listing, "Укажите путь к vintbas и внешний листинг BASIC");
  console.log(`Листинг SHA-256 ${sha256(await readFile(listing))}`);
  for (const { id, description, input } of dialogs) {
    const stdin = input.join("\n") + "\n";
    const expected = transcript(reference, [listing], stdin);
    const actual = transcript(process.execPath, [cli, listing], stdin);
    if (!expected.equals(actual)) {
      let offset = 0;
      const commonLength = Math.min(actual.length, expected.length);
      while (offset < commonLength && actual[offset] === expected[offset]) offset += 1;
      const line = expected.subarray(0, offset).toString().split("\n").length;
      throw new Error(`${id}: расхождение в строке ${line}, смещение ${offset} байт\n`
        + `Vintage BASIC: ${JSON.stringify(expected.subarray(offset, offset + 64).toString())}\n`
        + `BASIC Console: ${JSON.stringify(actual.subarray(offset, offset + 64).toString())}`);
    }
    const hash = sha256(actual);
    console.log(`OK ${id}: ${description} (${actual.length} байт, SHA-256 ${hash})`);
  }
} catch (error) {
  console.error(`Сравнение остановлено: ${error.message}`);
  process.exitCode = 1;
}
