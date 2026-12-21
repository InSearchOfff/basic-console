const field = document.querySelector("#field");
const restart = document.querySelector("#restart");
const moves = [...document.querySelectorAll("[data-key]")];
const arrows = { ArrowUp: "w", ArrowLeft: "a", ArrowDown: "s", ArrowRight: "d" };
const decoder = new TextDecoder();

async function loadGame() {
  // The linker supplies a WASI polling import, but the game never waits on files or timers.
  const wasi = { poll_oneoff: () => 52 }; // WASI ENOSYS.
  const { instance } = await WebAssembly.instantiate(globalThis.polarWasm, {
    wasi_snapshot_preview1: wasi,
  });
  const game = instance.exports;
  game._initialize();
  return game;
}

async function main() {
  try {
    const game = await loadGame();

    function render() {
      const start = game.web_render();
      const memory = new Uint8Array(game.memory.buffer);
      const end = memory.indexOf(0, start);
      field.textContent = decoder.decode(memory.subarray(start, end));
      for (const button of moves) button.disabled = Boolean(game.web_finished());
    }

    function start() {
      if (!game.web_reset()) throw new Error("Ошибка инициализации Lua");
      render();
    }

    function act(key) {
      if (game.web_finished()) return;
      if (!game.web_key(key.charCodeAt(0))) {
        field.textContent = "Ошибка исполнения правил Lua";
        for (const button of moves) button.disabled = true;
        return;
      }
      render();
    }

    start();
    restart.disabled = false;
    restart.addEventListener("click", start);
    for (const button of moves) button.addEventListener("click", () => act(button.dataset.key));
    document.addEventListener("keydown", (event) => {
      const key = arrows[event.key] ?? event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey || event.altKey || !["w", "a", "s", "d"].includes(key)) return;
      event.preventDefault();
      act(key);
    });
  } catch (error) {
    field.textContent = `Не удалось загрузить игру.\n${error.message}`;
  }
}

main();
