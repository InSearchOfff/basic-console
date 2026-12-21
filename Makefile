ZIG ?= zig
WASI_CC ?= $(if $(WASI_SDK_PATH),$(WASI_SDK_PATH)/bin/clang,clang)
CFLAGS ?= -O2

ifeq ($(OS),Windows_NT)
EXEEXT = .exe
ifeq ($(origin CC),default)
CC = gcc
endif
endif

HOST_CC ?= $(CC)
BUILD_TOOL = .polar-build-tool$(EXEEXT)
BUILD_COMMAND = "$(abspath $(BUILD_TOOL))"

NATIVE = build/native
PORTS = build/ports
WEB = $(PORTS)/web
SCRIPT = build/generated/relay_script.h
GAME = $(NATIVE)/polar-signal$(EXEEXT)
TESTS = $(NATIVE)/relay-tests$(EXEEXT)
WINDOWS_X86 = $(PORTS)/windows-x86
WINDOWS_X64 = $(PORTS)/windows-x64
WINDOWS_GAMES = $(WINDOWS_X86)/polar-signal.exe $(WINDOWS_X64)/polar-signal.exe
WINDOWS_TESTS = $(WINDOWS_X86)/relay-tests.exe $(WINDOWS_X64)/relay-tests.exe
LUA = third_party/lua
LUA_SRC = $(wildcard $(LUA)/*.c)
LUA_HEADERS = $(wildcard $(LUA)/*.h)
LUA_OBJS = $(patsubst $(LUA)/%.c,$(NATIVE)/lua/%.o,$(LUA_SRC))
INCLUDES = -I$(LUA) -Igame -Ibuild/generated
CORE_SRC = game/relay.c game/render.c
CORE_DEPS = game/relay.h $(SCRIPT) $(LUA_HEADERS) Makefile
TEST_SRC = tests/checks.c tests/main.c
TEST_DEPS = tests/checks.h
CROSS_FLAGS = -std=c17 -O2 $(INCLUDES)
.DELETE_ON_ERROR:

.PHONY: all run test web windows-x86 windows-x64

all: $(GAME)

run: $(GAME)
	"$(abspath $(GAME))"

test: $(TESTS)
	"$(abspath $(TESTS))" lua
	"$(abspath $(TESTS))" story
	"$(abspath $(TESTS))" model

web: $(WEB)/polar-wasm.js $(WEB)/index.html $(WEB)/app.js

windows-x86: $(WINDOWS_X86)/polar-signal.exe $(WINDOWS_X86)/relay-tests.exe

windows-x64: $(WINDOWS_X64)/polar-signal.exe $(WINDOWS_X64)/relay-tests.exe

$(BUILD_TOOL): tools/build.c Makefile
	$(HOST_CC) -std=c17 -O2 "$<" -o "$@"

build/generated $(NATIVE) $(NATIVE)/lua $(WEB) $(WINDOWS_X86) $(WINDOWS_X64): | $(BUILD_TOOL)
	$(BUILD_COMMAND) mkdir "$@"

$(SCRIPT): game/relay.lua $(BUILD_TOOL) | build/generated
	$(BUILD_COMMAND) embed-lua "$<" "$@"

$(NATIVE)/lua/%.o: $(LUA)/%.c $(LUA_HEADERS) Makefile | $(NATIVE)/lua
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) -I$(LUA) -c $< -o $@

$(GAME): $(CORE_SRC) app/terminal.c $(LUA_OBJS) $(CORE_DEPS) | $(NATIVE)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) app/terminal.c $(LUA_OBJS) $(LDFLAGS) $(LDLIBS) -lm -o $@

$(TESTS): $(CORE_SRC) $(TEST_SRC) $(LUA_OBJS) $(CORE_DEPS) $(TEST_DEPS) | $(NATIVE)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) $(TEST_SRC) $(LUA_OBJS) $(LDFLAGS) $(LDLIBS) -lm -o $@

$(WEB)/polar.wasm: $(CORE_SRC) $(LUA_SRC) app/web.c $(CORE_DEPS) | $(WEB)
	"$(WASI_CC)" --target=wasm32-wasip1 -mexec-model=reactor -mexception-handling \
	    -mllvm -wasm-enable-sjlj -mllvm -wasm-use-legacy-eh=false -Dl_signalT=int $(CROSS_FLAGS) \
	    -Wl,--export-memory -Wl,--export=web_reset -Wl,--export=web_key \
	    -Wl,--export=web_render -Wl,--export=web_finished $(CORE_SRC) $(LUA_SRC) app/web.c -lsetjmp -lm -o $@

$(WEB)/polar-wasm.js: $(WEB)/polar.wasm $(BUILD_TOOL) | $(WEB)
	$(BUILD_COMMAND) embed-wasm "$<" "$@"

$(WEB)/%: app/browser/% $(BUILD_TOOL) | $(WEB)
	$(BUILD_COMMAND) copy "$<" "$@"

$(WINDOWS_X86)/%.exe: WINDOWS_TARGET = x86-windows-gnu
$(WINDOWS_X86)/polar-signal.exe $(WINDOWS_X86)/relay-tests.exe: | $(WINDOWS_X86)
$(WINDOWS_X64)/%.exe: WINDOWS_TARGET = x86_64-windows-gnu
$(WINDOWS_X64)/polar-signal.exe $(WINDOWS_X64)/relay-tests.exe: | $(WINDOWS_X64)

$(WINDOWS_GAMES): %/polar-signal.exe: $(CORE_SRC) $(LUA_SRC) app/terminal.c $(CORE_DEPS)
	"$(ZIG)" cc -target $(WINDOWS_TARGET) $(CROSS_FLAGS) $(CORE_SRC) $(LUA_SRC) app/terminal.c -lm -o "$@"

$(WINDOWS_TESTS): %/relay-tests.exe: $(CORE_SRC) $(LUA_SRC) $(TEST_SRC) $(CORE_DEPS) $(TEST_DEPS)
	"$(ZIG)" cc -target $(WINDOWS_TARGET) $(CROSS_FLAGS) $(CORE_SRC) $(LUA_SRC) $(TEST_SRC) -lm -o "$@"
