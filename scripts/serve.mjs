import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.argv[2] ?? "8080");
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Неверный порт");
const html = await readFile(new URL("../build/index.html", import.meta.url));

createServer((request, response) => {
  if (!["/", "/index.html"].includes(request.url)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": html.length,
  }).end(request.method === "HEAD" ? undefined : html);
}).listen(port, "127.0.0.1", () => {
  console.log(`BASIC Console: http://127.0.0.1:${port}/`);
});
