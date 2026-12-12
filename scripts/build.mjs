import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (file) => readFile(new URL(file, root), "utf8");
const out = (file) => new URL("build/" + file, root);

const [parser, runtime, cli, html, css, web, sample] = await Promise.all([
  "src/parser.mjs", "src/runtime.mjs", "src/cli.mjs", "web/index.html",
  "web/style.css", "web/app.mjs", "examples/signal.bas",
].map(read));

const core = parser.replace(/^export /gm, "") + "\n"
  + runtime.replace(/^import .*"\.\/parser\.mjs";\n/m, "").replace(/^export /gm, "");
const webModule = core + "\nconst sampleSource = " + JSON.stringify(sample) + ";\n" + web;
const cliModule = core + "\n" + cli.replace(/^import .*"\.\/runtime\.mjs";\n/m, "");

await mkdir(out("."), { recursive: true });
await Promise.all([
  writeFile(out("basic.mjs"), cliModule),
  writeFile(out("index.html"), html.replace("/* CSS */", () => css)
    .replace("/* JS */", () => webModule.replace(/<\/script/gi, "<\\/script"))),
  copyFile(new URL("examples/signal.bas", root), out("signal.bas")),
]);
console.log("Сборка готова: build/index.html и build/basic.mjs");
