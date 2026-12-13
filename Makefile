NODE ?= node
BASIC ?= .local/jumpingballs.bas
VINTBAS ?= $(if $(wildcard .local/vintbas),.local/vintbas,vintbas)

.PHONY: all run test

all:
	$(NODE) scripts/build.mjs

run: all
	$(NODE) build/basic.mjs "$(BASIC)"

test: all
	$(NODE) tests/compare.mjs "$(BASIC)" "$(VINTBAS)"
