import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dialogs } from "./dialogs.mjs";

const [listing, vintage] = process.argv.slice(2);
const cli = fileURLToPath(new URL("../build/basic.mjs", import.meta.url));
const logs = new URL("../build/logs/", import.meta.url);

function run(command, args, stdin) {
  const result = spawnSync(command, args, { input: stdin, timeout: 10_000 });
  if (result.error) throw result.error;
  if (result.status !== 0 || result.stderr.length) {
    throw new Error(`${command}: ${result.stderr.toString().trim() || result.status}`);
  }
  return result.stdout;
}

function normalize(log) {
  // Разные ОС могут записать один и тот же перевод строки как CRLF или LF.
  return Buffer.from(log.toString("utf8").replace(/\r\n/g, "\n"));
}

try {
  const source = normalize(readFileSync(listing));
  const hash = createHash("sha256").update(source).digest("hex");
  if (hash !== "8a3e4898dc6665afd0e0dc90d2f0c73558d95a2647b34bbd39c4f79b190994f9") {
    throw new Error("Для теста нужен листинг Jumping Balls из архива Roug");
  }

  mkdirSync(logs, { recursive: true });
  for (const { id, description, input } of dialogs) {
    const stdin = input.join("\n") + "\n";
    const original = run(vintage, [listing], stdin);
    const port = run(process.execPath, [cli, listing], stdin);

    writeFileSync(new URL(id + ".vintage.log", logs), original);
    writeFileSync(new URL(id + ".port.log", logs), port);

    const expected = normalize(original);
    const actual = normalize(port);
    if (!expected.equals(actual)) {
      let offset = 0;
      const sharedLength = Math.min(expected.length, actual.length);
      while (offset < sharedLength && expected[offset] === actual[offset]) offset += 1;
      throw new Error(`${id}: отличие с байта ${offset + 1}, см. build/logs/${id}.*.log`);
    }
    console.log(`OK ${id}: ${description} (${actual.length} байт)`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
