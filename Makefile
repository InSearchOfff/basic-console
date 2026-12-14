CMAKE ?= $(if $(wildcard .local/cmake/bin/cmake),.local/cmake/bin/cmake,cmake)
CTEST ?= $(if $(wildcard .local/cmake/bin/ctest),.local/cmake/bin/ctest,ctest)

.PHONY: all run test

all:
	$(CMAKE) -S . -B build/native
	$(CMAKE) --build build/native

run: all
	./build/native/polar-signal

test: all
	$(CTEST) --test-dir build/native --output-on-failure
