# Полярный сигнал

На поле 5×5 нужно собрать два маяка и дойти до станции за 12 допустимых ходов. Управление — WASD. В терминале после буквы нужно нажать Enter.

## Сборка на macOS

Если в терминале нет команд `cc` и `make`, установите инструменты разработчика командой `xcode-select --install`.

1. Склонируйте проект и перейдите в его папку.

   ```sh
   git clone https://github.com/InSearchOfff/basic-console.git
   cd basic-console
   ```

2. Соберите игру.

   ```sh
   make
   ```

3. Запустите её.

   ```sh
   ./build/native/polar-signal
   ```

Для запуска тестов выполните `make test`. Сценарий `check_story` проверяет победу на последней единице энергии. [tests/checks.c](tests/checks.c#L29)

## Сборка для браузера на macOS

1. Один раз скачайте и распакуйте компилятор в папке проекта. Имя архива выбирается по процессору Mac. [WASI SDK 35.0](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35)

   ```sh
   mkdir -p .local/wasi-sdk-35
   curl -fL --retry 2 "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/wasi-sdk-35.0-$(uname -m)-macos.tar.gz" -o .local/wasi-sdk-35.tar.gz
   tar -xzf .local/wasi-sdk-35.tar.gz -C .local/wasi-sdk-35 --strip-components=1
   ```

2. Соберите веб-версию.

   ```sh
   make web WASI_SDK_PATH="$PWD/.local/wasi-sdk-35"
   ```

3. Откройте готовую страницу. Веб-версия целиком находится в этом файле и запускается с диска.

   ```sh
   open build/ports/web/index.html
   ```

## Какие файлы участвуют в веб-сборке

1. `Makefile` компилирует `tools/build.c` в служебную программу. Она сохраняет текст `game/relay.lua` в сгенерированный заголовок `build/generated/relay_script.h`. [Правило сборки](Makefile#L57)
2. Clang с параметром `--target=wasm32-wasip1` компилирует `app/web.c`, `game/relay.c`, `game/render.c` и исходники из `third_party/lua` в `build/generated/polar.wasm`. [Команда компиляции](Makefile#L75)
3. Утилита берёт разметку и загрузчик из `tools/web_page.h`, встраивает между ними байты `polar.wasm` и записывает готовый `build/ports/web/index.html`. [Шаблон страницы](tools/web_page.h) · [Правило упаковки](Makefile#L81)

## Как один ход проходит через файлы

1. В терминале `app/terminal.c` читает букву и вызывает `relay_step()`. В браузере встроенный JavaScript передаёт нажатие в `web_key()` из `app/web.c`, и та тоже вызывает `relay_step()`. [Терминал](app/terminal.c#L31) · [JavaScript в шаблоне](tools/web_page.h#L77) · [WebAssembly](app/web.c#L11)
2. `relay_step()` в `game/relay.c` передаёт состояние и клавишу в функцию `move()` из `game/relay.lua`. Lua проверяет ход и обновляет позицию, энергию и маяки. [Связь C с Lua](game/relay.c#L101) · [Правила игры](game/relay.lua#L26)
3. `game/render.c` формирует текст поля из обновлённого состояния. Терминал печатает этот текст, а браузер получает его через `web_render()` и обновляет страницу. [Вывод поля](game/render.c) · [Вывод в браузере](app/web.c#L14)
