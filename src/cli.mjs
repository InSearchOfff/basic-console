import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { execute } from "./runtime.mjs";

const args = process.argv.slice(2);
if (args.length === 1 && ["--help", "-h"].includes(args[0])) {
  console.log("Использование: node build/basic.mjs <файл.bas>");
} else if (args.length !== 1) {
  console.error("Укажите файл: node build/basic.mjs <файл.bas>");
  process.exitCode = 2;
} else {
  let terminal;
  try {
    const source = await readFile(args[0], "utf8");
    terminal = createInterface({ input: process.stdin, crlfDelay: Infinity });
    const lines = terminal[Symbol.asyncIterator]();
    await execute(source, {
      write: (text) => process.stdout.write(text),
      read: async () => (await lines.next()).value,
    });
  } catch (error) {
    console.error(`Ошибка BASIC: ${error.message}`);
    process.exitCode = 1;
  } finally {
    terminal?.close();
    process.stdin.pause();
  }
}
