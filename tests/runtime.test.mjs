import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { execute } from "../src/runtime.mjs";

async function capture(source, inputs = [], options) {
  let output = "";
  const lines = inputs[Symbol.iterator]();
  await execute(source, {
    write: (text) => { output += text; },
    read: () => lines.next().value,
  }, options);
  return output;
}

test("сортировка строк, REM и ветвление до конца строки", async () => {
  const output = await capture(`
30 IF 0 THEN PRINT "unreachable": PRINT "unreachable"
40 IF 1 THEN PRINT "signal";: PRINT " received"
50 END
10 REM comment with invalid BASIC symbols: [{!
20 GOTO 30
`);
  assert.equal(output, "signal received\n");
});

test("массивы с двумя индексами и циклы, в том числе в подпрограмме", async () => {
  const output = await capture(`
10 DIM A(2,2)
20 FOR I=2 TO 1 STEP -1
30 GOSUB 100
40 NEXT I
50 PRINT A(1,2);A(2,2)
60 END
100 FOR J=1 TO 2
110 A(I,J)=I*10+J
120 NEXT J
130 RETURN
`);
  assert.equal(output, " 12  22 \n");
});

test("приоритет выражений, функции строк и формат PRINT", async () => {
  const output = await capture(`
10 PRINT TAB(3);MID$("ABCDE",2,3);RIGHT$("AB",1)
20 PRINT -2^2;2^3^2
30 PRINT "x","y";
40 PRINT LEFT$("EAST",1)
50 PRINT 0 OR 2; 2 AND 1
`);
  assert.equal(output, "   BCDB\n-4  512 \nx             yE\n 2  2 \n");
});

test("недостаточный, неверный и лишний ввод по правилам Vintage BASIC", async () => {
  const output = await capture(`
10 INPUT "Values";N,A$
20 PRINT N;A$
`, ["oops", "4", '"NORTH, EAST",EXTRA']);
  assert.equal(output, "Values? !NUMBER EXPECTED - RETRY INPUT LINE\n? ?? !EXTRA INPUT IGNORED\n 4 NORTH, EAST\n");
});

test("демонстрация проходит отказ, затем подтверждение", async () => {
  const source = await readFile(new URL("../examples/signal.bas", import.meta.url), "utf8");
  const output = await capture(source, ["1,5,3", "3,4,2"]);
  assert.match(output, /Allocation rejected[\s\S]*Transmission confirmed/);
  assert.match(output, /above minimum: 3 \n$/);
});

test("сообщения о синтаксической ошибке, границах, EOF и лимите шагов", async () => {
  await assert.rejects(capture('10 IF 1 PRINT "NO"'), /строка 10: ожидается THEN/);
  await assert.rejects(capture("10 PRINT T(11)"), /строка 10: индекс за границей/);
  await assert.rejects(capture("10 INPUT X"), /строка 10: конец входных данных/);
  await assert.rejects(capture("10 GOTO 10", [], { limit: 32 }), /превышен лимит операторов/);
});
