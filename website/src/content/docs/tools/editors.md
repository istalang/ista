---
title: Editors
description: How an editor shows the errors, types and docs of Ista code while you type. There is an extension for VS Code, and a language server for any other editor.
references:
  - src/editor/lsp/server.ts
  - src/cli/commands/lsp.ts
  - .vscode/extensions/ista/package.json
  - src/editor/vscode-client/server-command.ts
  - src/editor/vscode-client/extension.ts
  - src/editor
related:
  - tools/cli
  - tools/compiler-errors
  - start/coding-agents
  - start/install
  - tools/tooling-api
---

`ista lsp` is a language server, a program that an editor asks about your code. With it your editor shows errors as you type, completes names, shows a function's types and docs, goes to a definition, finds uses, renames, formats, and offers a fix for some errors.

## VS Code

Install [Ista from the marketplace](https://marketplace.visualstudio.com/items?itemName=istalang.ista), or in a terminal:

```sh
code --install-extension istalang.ista
```

It needs `ista`, in your project (`npm i -D @istalang/ista`) or [installed globally](/start/install/). Without it you get colors only.

- **Which `ista` it uses:** the one your open file's package installed, so the errors are those of the version you build with. Without one, it takes the workspace's, then `ista` from your `PATH`. The setting `ista.server.path` names another.
- **After you install or update Ista,** run **Ista: Restart Language Server** from the command palette.
- **In a folder you haven't marked as trusted,** you get colors only. Starting the server would run the project's own code.

## Neovim

Neovim 0.11 or later needs no plugin. This goes in your `init.lua`:

```lua
vim.filetype.add({ extension = { ista = 'ista' } })

vim.lsp.config('ista', {
  cmd = { 'npx', 'ista', 'lsp', '--stdio' },
  filetypes = { 'ista' },
  root_markers = { 'package.ista' },
})
vim.lsp.enable('ista')
```

`root_markers` tells Neovim that a project is the folder with `package.ista`.

## Helix

This goes in `languages.toml`:

```toml
[[language]]
name = "ista"
scope = "source.ista"
file-types = ["ista"]
roots = ["package.ista"]
comment-token = "#"
indent = { tab-width = 2, unit = "  " }
language-servers = ["ista"]

[language-server.ista]
command = "npx"
args = ["ista", "lsp", "--stdio"]
```

## Any other editor

An editor that speaks the Language Server Protocol needs two things: the command `ista lsp --stdio`, started in the project's folder, and the ending `.ista` of the files it is for. The server speaks over standard input and output.

It answers these requests:

| Request | Gives |
| --- | --- |
| diagnostics | errors and warnings, sent as you type |
| completion | names that fit where you type |
| signature help | the parameters of the call you are writing |
| hover | the type and the docs of a name |
| definition, references, rename | where a name comes from, where it is used, and a new name everywhere |
| document symbols, folding ranges | the outline of a file, and the parts you can fold |
| semantic tokens | colors from the compiler itself, so an editor without a grammar for Ista needs no other |
| inlay hints | the types you left out |
| formatting | the format of `ista fmt` |
| code actions | quick fixes, such as writing a missing `esc` or `clone` |

A file belongs to the nearest `package.ista` above it, so one server can serve a folder with several packages.

## When nothing shows

- **No errors, no colors from the server, nothing on hover:** run `ista check` in a terminal. If that works, the editor didn't start the server. Its log shows the command it tried.
- **"No module is named …" in every file:** the editor opened a folder outside the package. Open the one with `package.ista`, or one above it.
