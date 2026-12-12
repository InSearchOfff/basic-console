NODE ?= node
VINTBAS ?= vintbas
RUN_LISTING = $(if $(BASIC),$(BASIC),examples/signal.bas)
COMPARE_LISTING = $(if $(BASIC),$(BASIC),.local/jumpingballs.bas)
PORT ?= 8080

.PHONY: all build run web test verify compare

all: build

build:
	$(NODE) scripts/build.mjs

run: build
	$(NODE) build/basic.mjs "$(RUN_LISTING)"

web: build
	$(NODE) scripts/serve.mjs "$(PORT)"

test: build
	$(NODE) --test tests/runtime.test.mjs tests/cli.test.mjs

verify: build
	$(NODE) tests/compare.mjs "$(COMPARE_LISTING)"

compare: build
	$(NODE) tests/compare.mjs "$(COMPARE_LISTING)" "$(VINTBAS)"
