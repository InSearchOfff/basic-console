import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { dialogs, listingHash } from "./dialogs.mjs";

const [listing, reference] = process.argv.slice(2);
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
  assert.ok(listing, "Укажите путь к архивному листингу Jumping Balls");
  // Хеш привязан к тексту архивного листинга, а не к окончаниям строк файла.
  const source = (await readFile(listing, "utf8")).replace(/\r\n/g, "\n");
  assert.equal(sha256(source), listingHash, "Отличается версия листинга Jumping Balls");
  console.log(`Листинг SHA-256 ${listingHash}`);

  for (const { id, description, input, expectedHash } of dialogs) {
    const stdin = input.join("\n") + "\n";
    const actual = transcript(process.execPath, [cli, listing], stdin);

    if (reference) {
      const expected = transcript(reference, [listing], stdin);
      if (!expected.equals(actual)) {
        const commonLength = Math.min(actual.length, expected.length);
        let offset = 0;
        while (offset < commonLength && actual[offset] === expected[offset]) offset += 1;
        const line = expected.subarray(0, offset).toString().split("\n").length;
        throw new Error(`${id}: расхождение в строке ${line}, смещение ${offset} байт\n`
          + `Vintage BASIC: ${JSON.stringify(expected.subarray(offset, offset + 64).toString())}\n`
          + `BASIC Console: ${JSON.stringify(actual.subarray(offset, offset + 64).toString())}`);
      }
    }

    const hash = sha256(actual);
    assert.equal(hash, expectedHash, `${id}: вывод отличается от эталона Vintage BASIC 1.0.3`);
    console.log(`OK ${id}: ${description} (${actual.length} байт, SHA-256 ${hash})`);
  }
} catch (error) {
  console.error(`Сравнение остановлено: ${error.message}`);
  process.exitCode = 1;
}
