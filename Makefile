PYTHON ?= python3
ZIG ?= zig
CFLAGS ?= -O2

ifeq ($(OS),Windows_NT)
EXEEXT = .exe
endif

NATIVE = build/native
PORTS = build/ports
WEB = $(PORTS)/web
RULES = build/generated/rules.h
GAME = $(NATIVE)/polar-signal$(EXEEXT)
TESTS = $(NATIVE)/relay-tests$(EXEEXT)
WINDOWS_EXE = $(PORTS)/windows-x86/polar-signal.exe
X86_ELF = build/probe/relay-x86.elf
INCLUDES = -Iengine -Igame -Ibuild/generated
CORE_SRC = engine/vm.c game/relay.c
CORE_DEPS = engine/vm.h game/relay.h $(RULES) Makefile
TEST_SRC = tests/checks.c
TEST_DEPS = tests/checks.h
CROSS_FLAGS = -std=c17 -O2 $(INCLUDES)
FREESTANDING = -ffreestanding -fno-builtin -nostdlib

.PHONY: all run test web windows-x86 x86-probe

all: $(GAME)

run: $(GAME)
	./$(GAME)

test: $(TESTS)
	./$(TESTS) vm
	./$(TESTS) story
	./$(TESTS) model

web: $(WEB)/polar.wasm $(WEB)/index.html $(WEB)/app.mjs

windows-x86: $(WINDOWS_EXE)

x86-probe: $(X86_ELF)

$(RULES): game/relay.asm tools/assemble.py Makefile
	$(PYTHON) tools/assemble.py $< $@

$(GAME): $(CORE_SRC) app/terminal.c $(CORE_DEPS)
	mkdir -p $(@D)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) app/terminal.c $(LDFLAGS) $(LDLIBS) -o $@

$(TESTS): $(CORE_SRC) $(TEST_SRC) tests/main.c $(CORE_DEPS) $(TEST_DEPS)
	mkdir -p $(@D)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) $(TEST_SRC) tests/main.c $(LDFLAGS) $(LDLIBS) -o $@

$(WEB)/polar.wasm: $(CORE_SRC) app/web.c $(CORE_DEPS)
	mkdir -p $(@D)
	$(ZIG) cc -target wasm32-freestanding $(CROSS_FLAGS) $(FREESTANDING) \
	    -Wl,--no-entry -Wl,--export-memory -Wl,--export=web_reset -Wl,--export=web_key \
	    -Wl,--export=web_render -Wl,--export=web_finished $(CORE_SRC) app/web.c -o $@

$(WEB)/%: web/%
	mkdir -p $(@D)
	cp $< $@

$(WINDOWS_EXE): $(CORE_SRC) app/terminal.c $(CORE_DEPS)
	mkdir -p $(@D)
	$(ZIG) cc -target x86-windows-gnu $(CROSS_FLAGS) $(CORE_SRC) app/terminal.c -o $@

$(X86_ELF): $(CORE_SRC) $(TEST_SRC) tests/x86_entry.c $(CORE_DEPS) $(TEST_DEPS)
	mkdir -p $(@D)
	$(ZIG) cc -target x86-freestanding $(CROSS_FLAGS) $(FREESTANDING) -static \
	    -Wl,-e,architecture_probe $(CORE_SRC) $(TEST_SRC) tests/x86_entry.c -o $@
