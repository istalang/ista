---
title: Install
description: Ista is one npm package with the compiler, the test runner, the formatter and the editor support. This page covers three ways to get it, and the first program each of them runs.
references:
  - package.json
  - templates/init
  - docs/spec/17-programs-and-the-host/01-program-structure.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
  - src/cli
related:
  - start/quickstart
  - tools/editors
  - tools/cli
  - concepts/host
  - start/coding-agents
  - how-to/node-host
---

Everything comes with one npm package, `@istalang/ista`, which holds the `ista` command. You need Node.js 24 from 24.19, or 26.4 or later.

## Global installation

A global install is for standalone Ista projects, which need no Node.js application around them:

```sh
npm i -g @istalang/ista
mkdir hello && cd hello
ista init
make run
```

`ista init` asks which starter you want, and says what each one is for. Press Enter for `ista`, the standalone project. There, `make run` compiles the program to a single file, `main.mjs`, and runs it. Node.js runs that file by itself, so it needs no host of your own and no installed package.

The rest of these docs write `ista` as you would type it after this install.

## Install for a single project

Without a global install, you can use `npx` to run the init command:

```sh
mkdir hello && cd hello
npx @istalang/ista init
```

What runs the program depends on the starter you choose:

- **`ista`:** `make run` builds the program and runs it.
- **`node`:** `npm start` builds the program and runs it.

## Integrate into an existing Node.js project

Install the package as a development dependency:

```sh
npm i -D @istalang/ista
```

Then write two files by hand. `package.ista` is the manifest, which makes the folder an Ista package:

```ista title="package.ista"
from '/std/package' import Package

const package = Package:
  name: "example.com/your-name/hello"
  version: "0.1.0"
  ista: "^0.1"
  license: "UNLICENSED"
```

Change `name` to the address of your repository. The code goes in `main.ista`:

```ista title="main.ista"
# Your application provides this function.
extern fn greeting(name: String) -> String

# Your application calls this function, by its key.
fn greet(name: String) -> String: greeting(name) + "!"

# Nothing starts by itself: your application decides what runs.
live async fn main(): ()
```

A function's key is its file, its name and the types of its parameters, and `/pkg` is the folder of the manifest. So `greet` is `/pkg/main.greet(String)`, and your application provides `greeting` under `/pkg/main.greeting(String)`.

Add two scripts to your `package.json`. A script finds the `ista` that the project installed:

```json title="package.json"
{
  "scripts": {
    "build": "ista build main.ista --out main.mjs",
    "start": "npm run build && node host.ts"
  }
}
```

`npm run build` compiles the file to a module, `main.mjs`, that your application imports like any other, and uses this way:

```ts title="host.ts"
import program from './main.mjs';

const externs = {
  '/pkg/main.greeting(String)': (name: string) => `Hello, ${name}`,
};

const end = await program.start({
  function: '/pkg/main.greet(String)',
  arguments: ['world'],
  externs,
});

if (end.kind === 'finished') {
  console.log(end.encoded?.outcome);
} else {
  console.error(end);
}
```

`npm start` prints `Hello, world!`. A [host for Node.js](/how-to/node-host/) goes on from here.

With a global install too, a plain `ista` typed in this project runs the copy that the project installed, so every command uses the version you build with.

## Connect your editor

There is an [extension for VS Code](https://marketplace.visualstudio.com/items?itemName=istalang.ista), and `ista lsp` is a language server for any other editor that supports one. [Editors](/tools/editors/) shows how to set up both, so that you see errors and types as you type.
