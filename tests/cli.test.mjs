import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../build/basic.mjs", import.meta.url));
const sample = fileURLToPath(new URL("../build/signal.bas", import.meta.url));

test("CLI принимает сценарий через stdin и завершает игру", () => {
  const run = spawnSync(process.execPath, [cli, sample], {
    input: "3,4,2\n",
    encoding: "utf8",
    timeout: 5000,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  assert.match(run.stdout, /Transmission confirmed/);
});

test("CLI сообщает об исчерпанном stdin и возвращает код 1", () => {
  const run = spawnSync(process.execPath, [cli, sample], {
    input: "",
    encoding: "utf8",
    timeout: 5000,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /строка 80: конец входных данных/);
});
