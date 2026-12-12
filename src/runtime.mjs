import { compile, isStringName } from "./parser.mjs";

const numberInput = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/i;

function number(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("требуется конечное число");
  }
  return value;
}

function string(value) {
  if (typeof value !== "string") throw new Error("требуется строка");
  return value;
}

function binary(operator, left, right) {
  if (operator === "+" && typeof left === "string") {
    const value = left + string(right);
    if (value.length > 128_000) throw new Error("слишком длинная строка");
    return value;
  }
  if (typeof left !== typeof right) throw new Error("типы операндов различаются");
  switch (operator) {
    case "=": return -Number(left === right);
    case "<>": return -Number(left !== right);
    case "<": return -Number(left < right);
    case ">": return -Number(left > right);
    case "<=": return -Number(left <= right);
    case ">=": return -Number(left >= right);
  }
  number(left);
  number(right);
  switch (operator) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/":
      if (right === 0) throw new Error("деление на ноль");
      return left / right;
    case "^": return left ** right;
    case "AND": return right === 0 ? 0 : left;
    case "OR": return left || right;
    default: throw new Error(`неизвестный оператор ${operator}`);
  }
}

function builtin(name, args) {
  const counts = { ABS: [1], INT: [1], LEN: [1], "LEFT$": [2], "RIGHT$": [2], "MID$": [2, 3] };
  if (!counts[name]?.includes(args.length)) throw new Error(`неверный вызов ${name}`);
  const [first, second, third] = args;
  switch (name) {
    case "ABS": return Math.abs(number(first));
    case "INT": return Math.floor(number(first));
    case "LEN": return string(first).length;
    case "LEFT$": return string(first).slice(0, Math.max(0, Math.floor(number(second))));
    case "RIGHT$": {
      const text = string(first);
      return text.slice(Math.max(0, text.length - Math.max(0, Math.floor(number(second)))));
    }
    case "MID$": {
      const start = Math.floor(number(second)) - 1;
      if (start < 0) throw new Error("MID$ использует позиции с единицы");
      const text = string(first);
      return third === undefined ? text.slice(start) : text.slice(start, start + Math.max(0, Math.floor(number(third))));
    }
  }
}

function parseInput(line) {
  const fields = [];
  let rest = line;
  for (;;) {
    const quoted = rest.trimStart().startsWith('"');
    const match = quoted ? rest.match(/^\s*"([^"]*)"\s*(,|$)/) : rest.match(/^([^,]*)(,|$)/);
    if (!match) throw new Error("кавычки в ответе");
    const text = quoted ? match[1] : match[1].trim();
    fields.push(text);
    if (!match[2]) return fields;
    rest = rest.slice(match[0].length);
  }
}

function inputValue(field, name) {
  if (isStringName(name)) return field;
  if (!numberInput.test(field)) throw new Error("ожидается число");
  return number(Number(field));
}

export async function execute(source, io, { limit = 100_000, signal, yieldControl } = {}) {
  const { program, labels } = compile(source);
  const scalars = new Map();
  const arrays = new Map();
  const loops = [];
  const calls = [];
  let column = 0;
  let outputLength = 0;
  let pc = 0;
  let steps = 0;

  function write(text) {
    outputLength += text.length;
    if (outputLength > 256_000) throw new Error("превышен лимит вывода");
    const newline = text.lastIndexOf("\n");
    column = newline < 0 ? column + text.length : text.length - newline - 1;
    io.write(text);
  }

  function cell(ref) {
    if (!ref.indices.length) return [scalars, ref.name];
    if (!arrays.has(ref.name)) arrays.set(ref.name, { bounds: [10], items: new Map() });
    const array = arrays.get(ref.name);
    const indices = ref.indices.map((index) => Math.floor(number(evaluate(index))));
    if (indices.length !== array.bounds.length) throw new Error(`размерность массива ${ref.name}`);
    if (indices.some((index, i) => index < 0 || index > array.bounds[i])) {
      throw new Error(`индекс за границей массива ${ref.name}`);
    }
    return [array.items, indices.join(",")];
  }

  function evaluate(expression) {
    switch (expression.kind) {
      case "literal": return expression.value;
      case "unary": {
        const value = number(evaluate(expression.operand));
        return expression.operator === "-" ? -value : value;
      }
      case "binary": {
        const result = binary(expression.operator, evaluate(expression.left), evaluate(expression.right));
        return typeof result === "number" ? number(result) : result;
      }
      case "call": return builtin(expression.name, expression.indices.map(evaluate));
      case "reference": {
        const [store, key] = cell(expression);
        return store.get(key) ?? (isStringName(expression.name) ? "" : 0);
      }
    }
  }

  function assign(ref, value) {
    const [store, key] = cell(ref);
    store.set(key, isStringName(ref.name) ? string(value) : number(value));
  }

  function jump(target) {
    if (!labels.has(target)) throw new Error(`строка ${target} отсутствует`);
    pc = labels.get(target);
  }

  async function input(statement) {
    let remaining = statement.refs;
    let prompt = statement.prompt + "? ";
    while (true) {
      write(prompt);
      const line = await io.read();
      signal?.throwIfAborted();
      if (line === undefined) throw new Error("конец входных данных");
      let fields;
      let values;
      try {
        fields = parseInput(line);
        values = fields.slice(0, remaining.length)
          .map((field, index) => inputValue(field, remaining[index].name));
      } catch {
        write("!NUMBER EXPECTED - RETRY INPUT LINE\n");
        prompt = "? ";
        continue;
      }
      values.forEach((value, index) => assign(remaining[index], value));
      if (fields.length > remaining.length) write("!EXTRA INPUT IGNORED\n");
      if (values.length === remaining.length) return;
      remaining = remaining.slice(values.length);
      prompt = "?? ";
    }
  }

  function print(statement) {
    for (const part of statement.parts) {
      if (part.kind === "separator") continue;
      if (part.kind === "zone") {
        write(" ".repeat(14 - column % 14));
      } else if (part.kind === "call" && part.name === "TAB") {
        if (part.indices.length !== 1) throw new Error("TAB требует один аргумент");
        const target = Math.floor(number(evaluate(part.indices[0])));
        if (target < 0 || target > 1024) throw new Error("неверная позиция TAB");
        write(" ".repeat(Math.max(0, target - column)));
      } else {
        const value = evaluate(part);
        write(typeof value === "number" ? `${value < 0 ? "" : " "}${number(value)} ` : value);
      }
    }
    if (statement.newline) write("\n");
  }

  while (pc < program.length) {
    signal?.throwIfAborted();
    const statement = program[pc++];
    try {
      steps += 1;
      if (steps > limit) throw new Error("превышен лимит операторов");
      if (yieldControl && steps % 1024 === 0) await yieldControl();
      switch (statement.kind) {
        case "noop": break;
        case "assign": assign(statement.ref, evaluate(statement.value)); break;
        case "print": print(statement); break;
        case "input": await input(statement); break;
        case "goto": jump(statement.target); break;
        case "gosub": calls.push({ pc, loopCount: loops.length }); jump(statement.target); break;
        case "return": {
          if (!calls.length) throw new Error("RETURN без GOSUB");
          const frame = calls.pop();
          if (loops.length > frame.loopCount) loops.length = frame.loopCount;
          pc = frame.pc;
          break;
        }
        case "branch":
          if (number(evaluate(statement.condition)) === 0) pc = statement.skip;
          break;
        case "dim":
          for (const ref of statement.refs) {
            if (arrays.has(ref.name)) throw new Error(`массив ${ref.name} уже объявлен`);
            const bounds = ref.indices.map((bound) => Math.floor(number(evaluate(bound))));
            if (!bounds.length || bounds.some((bound) => bound < 0)) throw new Error("неверный DIM");
            arrays.set(ref.name, { bounds, items: new Map() });
          }
          break;
        case "for": {
          const { name, start, end, step } = statement;
          const initial = number(evaluate(start));
          const endValue = number(evaluate(end));
          const increment = number(evaluate(step));
          const last = loops.findLastIndex((loop) => loop.name === name);
          if (last >= 0) loops.length = last;
          scalars.set(name, initial);
          loops.push({ name, pc, end: endValue, step: increment });
          break;
        }
        case "next": {
          const index = statement.name === null ? loops.length - 1
            : loops.findLastIndex((loop) => loop.name === statement.name);
          if (index < 0) throw new Error("NEXT без FOR");
          const loop = loops[index];
          const value = number(scalars.get(loop.name) + loop.step);
          scalars.set(loop.name, value);
          loops.length = index + 1;
          if (loop.step >= 0 ? value <= loop.end : value >= loop.end) pc = loop.pc;
          else loops.pop();
          break;
        }
        case "stop": write(`!BREAK IN LINE ${statement.label}\n`); return;
        case "end": return;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error(`строка ${statement.label}: ${error.message}`, { cause: error });
    }
  }
}
