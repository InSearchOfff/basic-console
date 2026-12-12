const source = document.querySelector("#source");
const filename = document.querySelector("#filename");
const file = document.querySelector("#file");
const output = document.querySelector("#output");
const status = document.querySelector("#status");
const run = document.querySelector("#run");
const response = document.querySelector("#response");
const send = document.querySelector("#send");
const form = document.querySelector("#terminal-form");
let active;

function setStatus(text, error = false) {
  status.textContent = text;
  status.dataset.error = String(error);
}

function append(text) {
  output.append(document.createTextNode(text));
  output.scrollTop = output.scrollHeight;
}

function setInput(enabled) {
  response.disabled = !enabled;
  send.disabled = !enabled;
  if (enabled) response.focus();
}

function loadSample() {
  source.value = sampleSource;
  filename.textContent = "signal.bas";
}

document.querySelector("#sample").addEventListener("click", loadSample);
source.addEventListener("input", () => { filename.textContent = "Листинг изменён"; });
file.addEventListener("change", async () => {
  const selected = file.files[0];
  if (!selected) return;
  try {
    if (selected.size > 512_000) throw new Error("Размер файла превышает 512 КБ");
    const text = await selected.text();
    if (text.length > 128_000) throw new Error("Листинг превышает 128 000 символов");
    source.value = text;
    filename.textContent = selected.name;
    if (!active) setStatus("Готов к запуску");
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    file.value = "";
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!active?.resume || active.controller.signal.aborted) return;
  const line = response.value;
  response.value = "";
  const resume = active.resume;
  active.resume = null;
  append(line + "\n");
  setInput(false);
  setStatus("Выполняется");
  resume(line);
});

run.addEventListener("click", async () => {
  if (active) {
    active.controller.abort();
    active.resume?.(undefined);
    return;
  }
  const session = { controller: new AbortController(), resume: null };
  active = session;
  const { signal } = session.controller;
  output.textContent = "";
  response.value = "";
  run.textContent = "Остановить";
  setStatus("Выполняется");
  try {
    await execute(source.value, {
      write: append,
      read: () => new Promise((resolve) => {
        session.resume = resolve;
        setStatus("Ждёт ответа");
        setInput(true);
      }),
    }, { signal, yieldControl: () => new Promise((resolve) => setTimeout(resolve, 0)) });
    setStatus("Программа завершена");
  } catch (error) {
    if (signal.aborted) {
      setStatus("Программа остановлена");
    } else {
      append(`\nОшибка BASIC: ${error.message}\n`);
      setStatus("Ошибка выполнения", true);
    }
  } finally {
    active = null;
    setInput(false);
    run.textContent = "Запустить";
  }
});

loadSample();
