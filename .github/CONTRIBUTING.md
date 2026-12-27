# Contributing to Ista

## Before you start

- **A bug:** open an issue with the smallest program that shows it. A small fix can come straight as a pull request.
- **A change to the language or the standard library:** open an issue first. The [specification](../docs/spec/README.md) decides what Ista does, so we agree on the change there before anyone writes code.
- **A vulnerability:** never in a public issue. See the [security policy](SECURITY.md).

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Set up

You need Node.js 24 from 24.19, or 26.4 or later.

```sh
npm install
npm run build
```

## Make a change

[`AGENTS.md`](../AGENTS.md) has the conventions, the folders and every command, for people and coding agents alike. [`docs/arch/architecture.md`](../docs/arch/architecture.md) shows how the toolchain is organized: read it before adding a module.

While you work, run the tests of what you change, then the checks:

```sh
npm test -- src/formatter
npm run typecheck
npm run lint
```

`npm run fix` formats the code. `npm run verify` runs everything and takes long. You need it only for a change to the language.

A bug fix comes with a test that fails without it.

## Open a pull request

- Keep it to one change.
- Write each commit as one line, in Angular style: `fix(scanner): …`.
- Update the specification and the docs that your change makes wrong.

What you contribute is licensed as Ista is: [Apache-2.0 with the LLVM exception](../LICENSE).
