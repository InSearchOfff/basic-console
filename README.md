# Полярный сигнал

Терминальная ретроигра для семестрового проекта по разработке кроссплатформенных программных систем. Игрок управляет техником на поле 5×5. Нужно собрать два маяка и дойти до станции до окончания запаса энергии.

`@` — игрок, `*` — маяк, `#` — стена, `E` — станция. Каждый допустимый шаг тратит одну единицу энергии. Стены, выход за границу и попытка войти на станцию без обоих маяков энергию не тратят.

## Запуск в терминале

Для сборки нужны компилятор C17, CMake 3.18+ и Python 3. Python используется при сборке, чтобы преобразовать правила в байткод. После сборки игра запускается как обычный исполняемый файл.

В Unix выполните команды из папки проекта.

```sh
cmake -S . -B build/native
cmake --build build/native
./build/native/polar-signal
```

Команда `make run` выполняет эти три шага. Управление в терминале — `W`, `A`, `S`, `D` с подтверждением Enter. Выход — `Q`.

Для короткого показа введите `a`, затем `d`, `d`, `s`. Первый ход отклоняется, следующие три приводят к первому маяку. Полный выигрышный маршрут — `d d s d d w w w s s s s` со стартовой позиции.

## Windows и Web

На Windows можно собрать тем же CMake с MinGW из терминала.

```powershell
cmake -S . -B build/native -G "MinGW Makefiles"
cmake --build build/native
.\build\native\polar-signal.exe
```

Для кросс-сборки Windows x86 и Web потребуется [Zig](https://ziglang.org/download/) в PATH. В обоих случаях компилируется то же ядро на C.

```sh
cmake -S . -B build/ports -DPOLAR_WINDOWS_X86=ON -DPOLAR_WEB=ON
cmake --build build/ports --target polar-windows-x86 polar-web
```

Исполняемый файл Windows находится в `build/ports/windows-x86/polar-signal.exe`. Для Web выполните `python3 -m http.server 8080 --bind 127.0.0.1 --directory build/ports/web` и откройте `http://127.0.0.1:8080/`. Управление доступно через WASD, стрелки и кнопки на странице.

## Архитектура

- [game/relay.asm](game/relay.asm) задаёт карту и правила. Здесь проверяются ходы, списывается энергия и определяются условия победы и проигрыша.
- [tools/assemble.py](tools/assemble.py) переводит мнемоники и метки в таблицу инструкций при сборке.
- [engine/vm.c](engine/vm.c) исполняет инструкции. У ВМ собственный стек, 64 ячейки памяти и команды для арифметики, чтения, записи и переходов. Ячейки имеют фиксированную ширину 16 бит. Состояние игры хранится в ячейках и сохраняется между ходами.
- [app/terminal.c](app/terminal.c) подключает ввод и вывод через терминал. [app/web.c](app/web.c) экспортирует функции того же ядра в WebAssembly, а [web/app.mjs](web/app.mjs) передаёт нажатия и выводит состояние.

## Тесты

```sh
cmake -S . -B build/native
cmake --build build/native
ctest --test-dir build/native --output-on-failure
```

Эти же команды запускаются через `make test`.

| Тест | Что проверяет |
| --- | --- |
| `vm_unit` | Арифметику ВМ, границы памяти и стека, неверный переход и лимит циклов |
| `game_integration` | Границы поля, стену, закрытую станцию, победу на последней единице энергии и проигрыш |
| `model_based` | 500 воспроизводимых последовательностей по 32 действия. После каждого шага состояние ВМ сверяется с независимой моделью, включая позицию, энергию, маяки, карту и результат |

Реализация тестов находится в [tests/checks.c](tests/checks.c).

Для отдельной проверки на 32-битном x86 можно собрать ELF с теми же тестами и выполнить его в Unicorn.

```sh
cmake -S . -B build/probe -DPOLAR_X86_PROBE=ON
cmake --build build/probe --target polar-x86-probe
python3 -m venv .local/x86
.local/x86/bin/python -m pip install unicorn pyelftools
.local/x86/bin/python tools/check_x86.py build/probe/relay-x86.elf
```
