const file = document.querySelector("#file");
const output = document.querySelector("#output");
const answer = document.querySelector("#answer");
const form = document.querySelector("form");
const send = form.querySelector("button");
let resume;

function append(text) {
  output.append(document.createTextNode(text));
  output.scrollTop = output.scrollHeight;
}

function enableInput(enabled) {
  answer.disabled = !enabled;
  send.disabled = !enabled;
  if (enabled) answer.focus();
}

file.addEventListener("change", async () => {
  const listing = file.files[0];
  if (!listing) return;
  file.disabled = true;
  output.textContent = "";
  try {
    if (listing.size > 512_000) throw new Error("слишком большой файл");
    await execute(await listing.text(), {
      write: append,
      read: () => new Promise((resolve) => {
        resume = resolve;
        enableInput(true);
      }),
    });
    append("\nПрограмма завершена.\n");
  } catch (error) {
    append(`\nОшибка BASIC: ${error.message}\n`);
  } finally {
    file.value = "";
    file.disabled = false;
    enableInput(false);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!resume) return;
  const line = answer.value;
  const respond = resume;
  resume = null;
  answer.value = "";
  enableInput(false);
  append(line + "\n");
  respond(line);
});
