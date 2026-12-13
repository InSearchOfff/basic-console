import { mkdir, readFile, writeFile } from "node:fs/promises";

const project = new URL("../", import.meta.url);
const read = (file) => readFile(new URL(file, project), "utf8");
const out = (file) => new URL("build/" + file, project);

const [parser, runtime, cli, html, web] = await Promise.all([
  "src/parser.mjs", "src/runtime.mjs", "src/cli.mjs", "web/index.html", "web/app.mjs",
].map(read));

const core = parser.replace(/^export /gm, "") + "\n"
  + runtime.replace(/^import .*"\.\/parser\.mjs";\n/m, "").replace(/^export /gm, "");
const browser = (core + "\n" + web).replace(/<\/script/gi, "<\\/script");
const consoleApp = core + "\n" + cli.replace(/^import .*"\.\/runtime\.mjs";\n/m, "");

await mkdir(out("."), { recursive: true });
await Promise.all([
  writeFile(out("basic.mjs"), consoleApp),
  writeFile(out("index.html"), html.replace("/* JS */", () => browser)),
]);
