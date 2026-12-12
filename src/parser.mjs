const numberPattern = /^(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?/i;
const namePattern = /^[A-Z][A-Z0-9]*\$?/i;

export const isStringName = (name) => name.endsWith("$");
const functions = new Set(["ABS", "INT", "LEN", "LEFT$", "MID$", "RIGHT$", "TAB"]);
const precedence = new Map([
  ["OR", 1], ["AND", 2], ["=", 3], ["<>", 3], ["<", 3], [">", 3],
  ["<=", 3], [">=", 3], ["+", 4], ["-", 4], ["*", 5], ["/", 5], ["^", 7],
]);

function tokenize(text) {
  const tokens = [];
  for (let position = 0; position < text.length;) {
    const rest = text.slice(position);
    if (/^\s/.test(rest)) {
      position += 1;
      continue;
    }
    const string = rest.match(/^"([^"]*)"/);
    const number = rest.match(numberPattern);
    const name = rest.match(namePattern);
    const symbol = rest.match(/^(?:<>|<=|>=|[?+*\/^=<>:,();-])/);
    if (string) {
      tokens.push({ type: "string", value: string[1] });
      position += string[0].length;
    } else if (number) {
      tokens.push({ type: "number", value: Number(number[0]) });
      position += number[0].length;
    } else if (name) {
      const value = name[0].toUpperCase();
      tokens.push({ type: "name", value });
      if (value === "REM") break;
      position += name[0].length;
    } else if (symbol) {
      tokens.push({ type: "symbol", value: symbol[0] });
      position += symbol[0].length;
    } else {
      throw new Error(`символ или строка не распознаны около «${rest.slice(0, 20)}»`);
    }
  }
  tokens.push({ type: "eol" });
  return tokens;
}

class LineParser {
  constructor(text) {
    this.tokens = tokenize(text);
    this.position = 0;
  }

  get current() {
    return this.tokens[this.position];
  }

  at(value) {
    return this.current.type !== "string" && this.current.value === value;
  }

  take(value) {
    if (!this.at(value)) return false;
    this.position += 1;
    return true;
  }

  expect(value) {
    if (!this.take(value)) throw new Error(`ожидается ${value}`);
  }

  read(type) {
    if (this.current.type !== type) {
      throw new Error(type === "name" ? "ожидается имя переменной" : "ожидается число");
    }
    return this.tokens[this.position++].value;
  }

  list(readItem) {
    const items = [readItem()];
    while (this.take(",")) items.push(readItem());
    return items;
  }

  expression(minimum = 1, depth = 0) {
    if (depth >= 80) throw new Error("слишком глубокое выражение");
    const nested = (level = 1) => this.expression(level, depth + 1);
    let left;
    if (this.take("-")) {
      left = { kind: "unary", operator: "-", operand: nested(6) };
    } else if (this.take("+")) {
      left = { kind: "unary", operator: "+", operand: nested(6) };
    } else if (this.take("(")) {
      left = nested();
      this.expect(")");
    } else if (this.current.type === "number" || this.current.type === "string") {
      left = { kind: "literal", value: this.tokens[this.position++].value };
    } else {
      const ref = this.reference(nested);
      left = functions.has(ref.name) ? { ...ref, kind: "call" } : ref;
    }
    for (;;) {
      const operator = this.current.value;
      const priority = this.current.type === "string" ? 0 : precedence.get(operator) ?? 0;
      if (priority < minimum) return left;
      this.position += 1;
      const right = nested(priority + (operator === "^" ? 0 : 1));
      left = { kind: "binary", operator, left, right };
    }
  }

  reference(readExpression = () => this.expression()) {
    const name = this.read("name");
    let indices = [];
    if (this.take("(")) {
      indices = this.list(() => readExpression());
      this.expect(")");
    }
    return { kind: "reference", name, indices };
  }

  get atStatementEnd() {
    return this.current.type === "eol" || this.at(":");
  }

  print() {
    const parts = [];
    while (!this.atStatementEnd) {
      if (this.take(",")) {
        parts.push({ kind: "zone" });
      } else if (this.take(";")) {
        parts.push({ kind: "separator" });
      } else {
        parts.push(this.expression());
      }
    }
    const newline = !["zone", "separator"].includes(parts.at(-1)?.kind);
    return { kind: "print", parts, newline };
  }

  statement(depth = 0) {
    if (depth >= 80) throw new Error("слишком много вложенных условий");
    if (this.take("REM")) return { kind: "noop" };
    if (this.take("PRINT") || this.take("?")) return this.print();
    if (this.take("INPUT")) {
      let prompt = "";
      if (this.current.type === "string") {
        prompt = this.read("string");
        this.expect(";");
      }
      return { kind: "input", prompt, refs: this.list(() => this.reference()) };
    }
    if (this.take("IF")) {
      const condition = this.expression();
      this.expect("THEN");
      const consequent = this.current.type === "number"
        ? [{ kind: "goto", target: this.read("number") }]
        : this.statements(depth + 1);
      return { kind: "if", condition, consequent };
    }
    if (this.take("GOTO")) return { kind: "goto", target: this.read("number") };
    if (this.take("GOSUB")) return { kind: "gosub", target: this.read("number") };
    if (this.take("RETURN")) return { kind: "return" };
    if (this.take("FOR")) {
      const name = this.read("name");
      if (isStringName(name)) throw new Error("FOR требует числовую переменную");
      this.expect("=");
      const start = this.expression();
      this.expect("TO");
      const end = this.expression();
      const step = this.take("STEP") ? this.expression() : { kind: "literal", value: 1 };
      return { kind: "for", name, start, end, step };
    }
    if (this.take("NEXT")) {
      return { kind: "next", name: this.atStatementEnd ? null : this.read("name") };
    }
    if (this.take("DIM")) return { kind: "dim", refs: this.list(() => this.reference()) };
    if (this.take("END")) return { kind: "end" };
    if (this.take("STOP")) return { kind: "stop" };
    this.take("LET");
    const ref = this.reference();
    this.expect("=");
    return { kind: "assign", ref, value: this.expression() };
  }

  statements(depth = 0) {
    const statements = [];
    do {
      if (!this.atStatementEnd) statements.push(this.statement(depth));
    } while (this.take(":"));
    if (this.current.type !== "eol") throw new Error("ожидается конец оператора или двоеточие");
    return statements;
  }
}

export function compile(source) {
  if (source.length > 128_000) throw new Error("листинг превышает 128 000 символов");
  const lines = new Map();
  for (const [index, raw] of source.replace(/^\uFEFF/, "").split(/\r\n?|\n/).entries()) {
    if (!raw.trim()) continue;
    const match = raw.match(/^\s*(\d+)\s*(.*)$/);
    if (!match) throw new Error(`физическая строка ${index + 1}: требуется номер BASIC`);
    const label = Number(match[1]);
    if (!Number.isSafeInteger(label)) throw new Error("слишком большой номер строки");
    if (lines.has(label)) throw new Error(`строка ${label}: повтор номера`);
    try {
      lines.set(label, new LineParser(match[2]).statements());
    } catch (error) {
      throw new Error(`строка ${label}: ${error.message}`, { cause: error });
    }
  }
  if (!lines.size) throw new Error("листинг пуст");

  const program = [];
  const labels = new Map();
  function emit(statements, label) {
    for (const statement of statements) {
      if (statement.kind === "if") {
        const branch = { kind: "branch", condition: statement.condition, label };
        program.push(branch);
        emit(statement.consequent, label);
        branch.skip = program.length;
      } else {
        program.push({ ...statement, label });
      }
    }
  }
  for (const label of [...lines.keys()].sort((a, b) => a - b)) {
    labels.set(label, program.length);
    emit(lines.get(label), label);
  }
  return { program, labels };
}
