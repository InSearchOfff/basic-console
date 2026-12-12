NODE ?= node
VINTBAS ?= vintbas
BASIC ?= .local/jumpingballs.bas
PORT ?= 8080

.PHONY: all build run web test compare

all: build

build:
	$(NODE) scripts/build.mjs

run: build
	$(NODE) build/basic.mjs "$(BASIC)"

web: build
	$(NODE) scripts/serve.mjs "$(PORT)"

test: build
	$(NODE) --test tests/runtime.test.mjs tests/cli.test.mjs

compare: build
	$(NODE) tests/compare.mjs "$(VINTBAS)" "$(BASIC)"
