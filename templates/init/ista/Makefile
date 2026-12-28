# The `ista` on your path, or the package fetched for the command where there is none.
ISTA ?= $(if $(shell command -v ista),ista,npx @istalang/ista)

.PHONY: check build run

# Report every problem in the package.
check:
	$(ISTA) check

# Compile the program to one file that Node runs by itself.
build: main.mjs
main.mjs: package.ista $(wildcard *.ista)
	$(ISTA) build --standalone --out $@

# Build the program, and run it.
run: build
	./main.mjs
