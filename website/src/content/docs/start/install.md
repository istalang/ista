---
title: Install
description: Ista is one npm package with the compiler, the test runner, the formatter and the editor support. This page covers installing it and running a first program.
references:
  - package.json
  - docs/spec/17-programs-and-the-host/01-program-structure.md
  - src/cli
related:
  - tools/editors
  - tools/cli
  - start/coding-agents
---

Everything you need comes with one npm package, `@istalang/ista`. There is no server to set up and no account to make.

## Add the package

You need Node.js 24 from 24.19, or 26.4 or later. Make a folder and install the package in it:

```sh
mkdir hello && cd hello
npm i -D @istalang/ista
npx ista --help
```

The last command shows that it is there: it prints the list of commands that `ista` has.

## Start a project

In the same folder, run:

```sh
npx ista init
```

It writes two files. `package.ista` is the package's manifest: a short file with the package's name, its version, the version of Ista it needs and the programs in it. A folder with this file is an Ista package. `main.ista` is its first program:

```ista title="main.ista"
# The program starts here. `ista run` runs it and prints what it returns.
live async fn main() -> String: "Hello, world!"
```

`main` is where a program starts, and what it returns is the program's outcome. The words `live async` say that it runs in this process and may wait for something. Run it:

```sh
npx ista run
```

It prints `"Hello, world!"`.

While you write, `npx ista check` reports every problem in the package without running anything. [The ista command](/tools/cli/) lists all the others.

## Connect your editor

There is an extension for VS Code, and `ista lsp` is a language server for any other editor that supports one. [Editors](/tools/editors/) shows how to set up both, so that you see errors and types as you type.
