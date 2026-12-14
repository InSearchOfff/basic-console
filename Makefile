PYTHON ?= python3
ZIG ?= zig
WASI_CC ?= $(if $(WASI_SDK_PATH),$(WASI_SDK_PATH)/bin/clang,clang)
CFLAGS ?= -O2

ifeq ($(OS),Windows_NT)
EXEEXT = .exe
endif

NATIVE = build/native
PORTS = build/ports
WEB = $(PORTS)/web
SCRIPT = build/generated/relay_script.h
GAME = $(NATIVE)/polar-signal$(EXEEXT)
TESTS = $(NATIVE)/relay-tests$(EXEEXT)
WINDOWS_EXE = $(PORTS)/windows-x86/polar-signal.exe
WINDOWS_TESTS = $(PORTS)/windows-x86/relay-tests.exe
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

.PHONY: all run test web windows-x86

all: $(GAME)

run: $(GAME)
	./$(GAME)

test: $(TESTS)
	./$(TESTS) lua
	./$(TESTS) story
	./$(TESTS) model

web: $(WEB)/polar.wasm $(WEB)/index.html $(WEB)/app.mjs

windows-x86: $(WINDOWS_EXE) $(WINDOWS_TESTS)

$(SCRIPT): game/relay.lua tools/embed_lua.py Makefile
	$(PYTHON) tools/embed_lua.py $< $@

$(NATIVE)/lua/%.o: $(LUA)/%.c $(LUA_HEADERS) Makefile
	mkdir -p $(@D)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) -I$(LUA) -c $< -o $@

$(GAME): $(CORE_SRC) app/terminal.c $(LUA_OBJS) $(CORE_DEPS)
	mkdir -p $(@D)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) app/terminal.c $(LUA_OBJS) $(LDFLAGS) $(LDLIBS) -lm -o $@

$(TESTS): $(CORE_SRC) $(TEST_SRC) $(LUA_OBJS) $(CORE_DEPS) $(TEST_DEPS)
	mkdir -p $(@D)
	$(CC) -std=c17 $(CPPFLAGS) $(CFLAGS) $(INCLUDES) $(CORE_SRC) $(TEST_SRC) $(LUA_OBJS) $(LDFLAGS) $(LDLIBS) -lm -o $@

$(WEB)/polar.wasm: $(CORE_SRC) $(LUA_SRC) app/web.c $(CORE_DEPS)
	mkdir -p $(@D)
	"$(WASI_CC)" --target=wasm32-wasip1 -mexec-model=reactor -mexception-handling \
	    -mllvm -wasm-enable-sjlj -mllvm -wasm-use-legacy-eh=false -Dl_signalT=int $(CROSS_FLAGS) \
	    -Wl,--export-memory -Wl,--export=web_reset -Wl,--export=web_key \
	    -Wl,--export=web_render -Wl,--export=web_finished $(CORE_SRC) $(LUA_SRC) app/web.c -lsetjmp -lm -o $@

$(WEB)/%: web/%
	mkdir -p $(@D)
	cp $< $@

$(WINDOWS_EXE): $(CORE_SRC) $(LUA_SRC) app/terminal.c $(CORE_DEPS)
	mkdir -p $(@D)
	"$(ZIG)" cc -target x86-windows-gnu $(CROSS_FLAGS) $(CORE_SRC) $(LUA_SRC) app/terminal.c -lm -o $@

$(WINDOWS_TESTS): $(CORE_SRC) $(LUA_SRC) $(TEST_SRC) $(CORE_DEPS) $(TEST_DEPS)
	mkdir -p $(@D)
	"$(ZIG)" cc -target x86-windows-gnu $(CROSS_FLAGS) $(CORE_SRC) $(LUA_SRC) $(TEST_SRC) -lm -o $@
