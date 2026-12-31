/**
 * Layer rules for src/, and the isolation of the examples (examples/), the playground's workspace (playground/) and the site (website/), as an allow-list over resolved
 * paths: a module may import only its own
 * layer and the layers listed beneath it. A new layer is therefore rejected until it is listed
 * here (docs/arch/architecture.md, Layers).
 *
 * Biome's import rules match import specifiers, whose shape changes with directory depth, so they
 * can't state an allow-list reliably. This tool checks the files that imports resolve to. TypeScript
 * 7 has no JavaScript API, so it parses with swc. Tests and benchmarks may reach across layers for
 * their inputs, so they are excluded.
 *
 * npm packages may be imported anywhere: a library is a dependency like a lower layer. Node's
 * built-ins only where listed below; the compiler and runtime reach the file system, processes and
 * the clock through seams (architecture, Seams). Hashing is computation, not I/O, so it runs on
 * @noble/hashes, an npm package. `definition/` and the runtime may use `foundation/text/`: a trace
 * turns a Definition's line starts into positions with the line map's own search.
 *
 * Inside the parser, grammar categories reach one another only through the parsing context, and
 * the shared parts they all use import no category (src/compiler/parser/parser.ts). Inside the
 * checker, folders are layers too, and later phases read only its surface. The layers themselves,
 * as allow-lists, are dependency-layers.mjs's.
 */

import {
  beneathEveryLayer,
  checkerLayers,
  checkerSurface,
  layers,
  typeModelLayers,
} from './dependency-layers.mjs';

/** A layer's modules: its folder, less the folders of the layers inside it. */
const layerModules = (layer) => {
  const inner = checkerLayers
    .filter((other) => other.startsWith(`${layer}/`))
    .map((other) => other.slice(layer.length + 1));
  return inner.length === 0 ? `${layer}/` : `${layer}/(?!(?:${inner.join('|')})/)`;
};

const checkerFolder = (names) => `^src/compiler/checker/(${names.map(layerModules).join('|')})`;

/**
 * The modules wiring a body and a program together, which may import any folder and which no
 * folder imports: wiring/program/ (the program's checker and what it reads of its Program) and
 * wiring/body/ (a body's checker, its records, and the facts table reading them).
 */
const checkerWiring = '^src/compiler/checker/wiring/';

/** The checker's contracts: its entry, the contexts every check runs in, the models it surfaces. */
const checkerContracts = '^src/compiler/checker/([^/]+\\.ts$|contexts/|surface/)';

/**
 * The body's contract: the context a body is checked in and its constraint scopes, which name
 * inference too, whose system of variables a scope is. Only what checks a body imports it, never
 * the type model or inference, which it would otherwise reach through them.
 */
const bodyContract =
  '^src/compiler/checker/contexts/body/(body-context|body-records|scopes|locals)\\.ts$';

/** The layers the checker's contracts may name: diagnostics, and the type model beneath everything. */
const checkerModel = ['diagnostics', ...typeModelLayers];

/** The layers the body's contract may name: the model, and inference over it. */
const bodyModel = [...checkerModel, 'types/inference'];

/**
 * Layers that may use Node's built-ins: the apps, which wire Node's I/O into the seams, and
 * `project/`, which reads a project's files for both of them.
 */
const nodeLayers = ['cli', 'editor/lsp', 'project', 'editor/vscode-client'];

/** What a playground's runner in a thread imports of Node: the thread, and its stand-ins' folder. */
const threadBuiltins = ['worker_threads', 'fs', 'os', 'path', 'crypto'];

/** The modules of the playground workspace's parts `names`. */
const playgroundParts = (...names) => `^playground/(${names.join('|')})/`;

/** Node's built-ins a module might reach, which no browser has. */
const nodeBuiltins = [
  'fs',
  'path',
  'os',
  'url',
  'crypto',
  'child_process',
  'process',
  'stream',
  'timers',
  'util',
  'buffer',
  'events',
  'worker_threads',
  'module',
  'net',
  'http',
  'https',
  'zlib',
  'readline',
  'v8',
  'vm',
];

/** A layer is a folder (`compiler/program`) or a single module (`compiler/compile` is compile.ts). */
const layerPath = (names) => `^src/(${names.join('|')})(/|\\.ts$)`;

/**
 * The one module past the Node layers that imports a built-in: avsc takes and gives Buffers of
 * Node's `buffer`, so bytes cross into it there, through the same module avsc requires. A browser
 * bundle shims it for avsc anyway (src/live/browser-bundle.test.ts pins what it needs).
 */
const avscBuffers = '^src/definition/formats/avro/avsc-buffers\\.ts$';

const parserGrammar = '^src/compiler/parser/grammar/';

const parserCategory = `${parserGrammar}(expressions/|statements/|declarations/|types\\.ts$|patterns\\.ts$)`;

/**
 * What only tests run, by its file's suffix: tests, their kits, sweeps run in slices, benchmarks; an
 * example's React tests are `.tsx`.
 */
const testCode = ['test', 'test-kit', 'sweep', 'bench'];

export default {
  forbidden: [
    {
      name: 'parser-category-imports-category',
      severity: 'error',
      from: { path: parserCategory },
      to: { path: parserCategory, pathNot: `${parserGrammar}$1` },
    },
    {
      name: 'parser-part-imports-category',
      severity: 'error',
      from: { path: `${parserGrammar}parts/` },
      to: { path: parserCategory },
    },
    {
      // Layout sits beneath the parts: blocks, lists and line breaks know no construct.
      name: 'parser-layout-imports-grammar',
      severity: 'error',
      from: { path: `${parserGrammar}layout/` },
      to: { path: [parserCategory, `${parserGrammar}parts/`] },
    },
    ...checkerLayers.slice(0, -1).map((layer, index) => ({
      name: `checker-${layer.replaceAll('/', '-')}-imports-above`,
      severity: 'error',
      from: { path: checkerFolder([layer]) },
      to: { path: checkerFolder(checkerLayers.slice(index + 1)) },
    })),
    {
      name: 'checker-folder-unlisted',
      severity: 'error',
      from: {
        path: '^src/compiler/checker/[^/]+/',
        pathNot: `${checkerFolder(checkerLayers)}|${checkerWiring}|${checkerContracts}`,
      },
      to: { path: '^src/compiler/checker/' },
    },
    {
      name: 'checker-contract-imports-above-model',
      severity: 'error',
      from: {
        path: checkerContracts,
        pathNot: `${checkerWiring}|${bodyContract}`,
      },
      to: { path: checkerFolder(checkerLayers.filter((layer) => !checkerModel.includes(layer))) },
    },
    {
      name: 'checker-body-contract-imports-above-inference',
      severity: 'error',
      from: { path: bodyContract },
      to: { path: checkerFolder(checkerLayers.filter((layer) => !bodyModel.includes(layer))) },
    },
    {
      name: 'checker-model-imports-body-contract',
      severity: 'error',
      from: { path: checkerFolder(bodyModel) },
      to: { path: bodyContract },
    },
    {
      name: 'checker-folder-imports-wiring',
      severity: 'error',
      from: { path: '^src/compiler/checker/[^/]+/', pathNot: checkerWiring },
      to: { path: checkerWiring },
    },
    {
      // The Definition's passes over code sit beneath its verifiers: the instructions' effects and
      // the analyses over a code entry's paths, which codegen reads too, never reach validation/.
      name: 'definition-analysis-imports-validation',
      severity: 'error',
      from: { path: '^src/definition/(analysis|instructions)/' },
      to: { path: '^src/definition/validation/' },
    },
    {
      // Compiling or editing a program loads std sources without natives or the runtime they reach.
      name: 'std-loader-reaches-natives',
      severity: 'error',
      from: { path: '^src/stdlib/stdlib-loader\\.ts$' },
      to: { path: '^src/runtime/|natives\\.ts$', reachable: true },
    },
    {
      // Compiled JavaScript runs in a browser too, and a host's loop beside it, so nothing its
      // runtime library or that loop reaches, however far, is one of Node's built-ins, but the
      // `buffer` avsc needs, which `avscBuffers` alone imports (above).
      name: 'live-reaches-node',
      severity: 'error',
      from: { path: '^src/(live|hosting)/' },
      to: {
        path: `^(node:)?(${nodeBuiltins.join('|')})(/|$)`,
        pathNot: '^buffer$',
        reachable: true,
      },
    },
    {
      // A page serves the language from a worker (`@istalang/ista/language-server`), so nothing
      // that entry reaches, however far, is one of Node's built-ins, but avsc's `buffer` (its
      // `util` resolves to the npm package of that name, which no rule here counts as Node's,
      // while the bundle in editor/lsp/memory-server.test.ts counts it as a shim): files
      // come through the seam (project/project-files.ts), paths by pathe, URIs by the platform's URL.
      name: 'language-server-reaches-node',
      severity: 'error',
      from: { path: '^src/editor/lsp/language-server\\.ts$' },
      to: {
        path: `^(node:)?(${nodeBuiltins.join('|')})(/|$)`,
        pathNot: '^buffer$',
        reachable: true,
      },
    },
    {
      // A page runs a playground whole, session and runner (`@istalang/ista/playground`), so
      // nothing that entry reaches, however far, is one of Node's built-ins, but avsc's `buffer`:
      // the runner's worker thread is an entry of its own (`/playground/node`).
      name: 'playground-reaches-node',
      severity: 'error',
      from: { path: '^src/playground/entry\\.ts$' },
      to: {
        path: `^(node:)?(${nodeBuiltins.join('|')})(/|$)`,
        pathNot: '^buffer$',
        reachable: true,
      },
    },
    {
      // A session hears of a run what its runner tells, and a page what its session does, so of the
      // runtime they read an observer's types and pure functions alone (runtime/observer/).
      name: 'playground-session-reaches-runtime',
      severity: 'error',
      from: {
        path: layerPath(
          ['session', 'page', 'record', 'history'].map((part) => `playground/${part}`),
        ),
      },
      to: { path: '^src/runtime/', pathNot: '^src/runtime/observer/' },
    },
    {
      // What a session, its runner and its pages say to each other is read by all of them, so it
      // is beneath what each derives or keeps (docs/arch/playground.md, The two protocols).
      name: 'playground-protocol-reaches-up',
      severity: 'error',
      from: { path: '^src/playground/protocol/' },
      to: { path: '^src/playground/(history|session|page)/' },
    },
    {
      // The playground workspace's layers (playground/README.md, What it holds): the kit beneath
      // the view, beneath the panels, beneath the frame, beneath the shells. A plug-in's panel is
      // built from the kit alone, so nothing of it may need what is above.
      name: 'playground-kit-reaches-up',
      severity: 'error',
      from: { path: '^playground/kit/' },
      to: { path: playgroundParts('view', 'panels', 'frame', 'web', 'local') },
    },
    {
      name: 'playground-view-reaches-up',
      severity: 'error',
      from: { path: '^playground/view/' },
      to: { path: playgroundParts('panels', 'frame', 'web', 'local') },
    },
    {
      // A panel is drawn by whoever places it, and knows nothing of where: never the frame.
      name: 'playground-panels-reach-up',
      severity: 'error',
      from: { path: '^playground/panels/' },
      to: { path: playgroundParts('frame', 'web', 'local') },
    },
    {
      // The frame is drawn by a shell and knows neither: what a shell brings is the frame's props.
      name: 'playground-frame-reaches-up',
      severity: 'error',
      from: { path: '^playground/frame/', pathNot: '\\.(test|test-kit)\\.tsx?$' },
      to: { path: playgroundParts('web', 'local') },
    },
    {
      // A panel's folder is its own: what panels share is in panels/shared/, and the one list of
      // them all is built-in.ts, above every folder.
      name: 'playground-panel-reaches-another',
      severity: 'error',
      from: { path: '^playground/panels/([^/]+)/' },
      to: { path: '^playground/panels/[^/]+/', pathNot: '^playground/panels/(shared|$1)/' },
    },
    {
      // A Definition is compiled in process only by the runtime: its host deploys and test runner,
      // and the build's side programs (runtime/host/side-program.ts), so there is no second way to
      // run code at build time.
      name: 'in-process-compiled-outside-runtime',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/runtime/' },
      to: { path: '^src/runtime/run/compiled/in-process\\.ts$' },
    },
    {
      // A program's checker is made where its constants' evaluator is given (compile.ts
      // `checkerOf`), so no app checks a program another way than another app does.
      name: 'program-checker-made-outside-compile',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/compiler/(compile\\.ts$|checker/)' },
      to: { path: '^src/compiler/checker/wiring/program/program-checking\\.ts$' },
    },
    {
      name: 'checker-internals-imported',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/compiler/checker/' },
      to: {
        path: '^src/compiler/checker/',
        pathNot: `^src/compiler/checker/(${checkerSurface.join('|').replaceAll('.', '\\.')})$`,
      },
    },
    {
      // An example's page (the module its index.html loads) runs in a browser, so nothing it reaches,
      // however far, is one of Node's built-ins: Vite would externalize it, and the page would fail
      // as it loads.
      name: 'example-page-reaches-node',
      severity: 'error',
      from: { path: '^examples/[^/]+/(src/)?main\\.tsx$' },
      to: { path: `^(node:)?(${nodeBuiltins.join('|')})(/|$)`, reachable: true },
    },
    {
      // hosted-app's host runs any app's build and is what an integration keeps: it knows no
      // platform, no scenario and no app (messaging-design.md §2).
      name: 'hosted-app-host-imports-beside',
      severity: 'error',
      from: { path: '^examples/hosted-app/host/' },
      to: { path: '^examples/hosted-app/(?!host/)' },
    },
  ],
  allowed: [
    ...Object.entries(layers).map(([layer, beneath]) => ({
      from: { path: layerPath([layer]) },
      to: { path: layerPath([layer, ...beneath, ...beneathEveryLayer]) },
    })),
    { from: { path: '^src/' }, to: { dependencyTypes: ['npm'] } },
    { from: { path: layerPath(nodeLayers) }, to: { dependencyTypes: ['core'] } },
    { from: { path: avscBuffers }, to: { path: '^buffer$', dependencyTypes: ['core'] } },
    // A playground's runner in a worker thread (`@istalang/ista/playground/node`): the thread's
    // two ends, the only modules of the playground that import a built-in. The thread, and the
    // folder its stand-ins keep files in, which the two name, make and remove (`Base.scratch`).
    {
      from: { path: '^src/playground/runner/(thread-runner|runner-entry)\\.ts$' },
      to: { path: `^(${threadBuiltins.join('|')})$`, dependencyTypes: ['core'] },
    },
    // A panel imports the page's React, shared with it and never the package's own
    // (docs/arch/playground-plugins.md): the fixture's panels, which only tests load.
    {
      from: { path: '^src/playground/testing/fixture/host/[^/]+-panel\\.ts$' },
      to: { path: '^node_modules/react/' },
    },
    // The toolchain's version is its npm manifest's, imported as data so a browser bundle holds it.
    {
      from: { path: '^src/project/toolchain/toolchain-version\\.ts$' },
      to: { path: '^package\\.json$' },
    },
    // The language's configuration is the file the VS Code extension holds, imported as data so
    // an editor that is no VS Code is given the same.
    {
      from: { path: '^src/editor/language-configuration\\.ts$' },
      to: { path: '^\\.vscode/extensions/ista/language-configuration\\.json$' },
    },
    {
      // The VS Code client is bundled whole at build time, so what it imports are the package's
      // devDependencies; the package's own code, which runs from node_modules, may import none.
      from: { path: layerPath(['editor/vscode-client']) },
      to: { dependencyTypes: ['npm-dev'] },
    },
    // An example imports only itself, packages and Node: never another example, so each stays
    // whole on its own (examples/examples.ts). The hosting files at examples/'s top import each
    // other, packages and Node, and reach an example only through its conventions, never an import.
    { from: { path: '^examples/([^/]+)/' }, to: { path: '^examples/$1/' } },
    { from: { path: '^examples/[^/]+\\.ts$' }, to: { path: '^examples/[^/]+\\.ts$' } },
    { from: { path: '^examples/' }, to: { dependencyTypes: ['npm', 'npm-dev', 'core'] } },
    // The playground's workspace is a user of the toolchain too: it reaches it by the package's
    // exports alone, never its source, so the page bundles what a user's page would.
    { from: { path: '^playground/' }, to: { path: '^playground/' } },
    { from: { path: '^playground/' }, to: { dependencyTypes: ['npm', 'npm-dev', 'core'] } },
    // A subpath that exists for a browser alone: the resolver here resolves as Node does, so it
    // finds none, and the page's bundler, which resolves as a browser does, finds it.
    {
      from: { path: '^playground/web/' },
      to: { couldNotResolve: true, path: '^vscode-languageserver/browser$' },
    },
    // The site is a user of the toolchain, so it reaches it as the package alone, never its source.
    { from: { path: '^website/' }, to: { path: '^(website|skills)/' } },
    // Its playground page is the playground workspace's web shell, with the site's own examples.
    { from: { path: '^website/src/playground/' }, to: { path: '^playground/' } },
    { from: { path: '^website/' }, to: { dependencyTypes: ['npm', 'npm-dev', 'core'] } },
    // Astro's own modules, which it provides as it builds.
    { from: { path: '^website/' }, to: { couldNotResolve: true, path: '^astro:' } },
    // A program a page starts is built beside it, by the reader or by its test.
    { from: { path: '^website/programs/' }, to: { couldNotResolve: true, path: '^\\./builds/' } },
    // A program an example's preparation builds (`ista build`, into its gitignored build/), which
    // nothing resolves before it runs.
    { from: { path: '^examples/' }, to: { couldNotResolve: true, path: '/build/[^/]+\\.js$' } },
  ],
  allowedSeverity: 'error',
  options: {
    parser: 'swc',
    tsConfig: { fileName: 'tsconfig.json' },
    // Tests, and gitignored build output, which no layer rule is about: the examples' (`build/`)
    // and the site's (`website/dist/`), whose bundled playground the parser cannot even read.
    exclude: {
      path: [`\\.(${testCode.join('|')})\\.tsx?$`, '^examples/[^/]+/build/', '^website/dist/'],
    },
    doNotFollow: { path: 'node_modules' },
    // The examples import `@istalang/ista`, a link to the root: kept as the package it is, never followed
    // into the build it resolves to.
    preserveSymlinks: true,
    // Subpaths resolve through a package's `exports`, as Node resolves them: some exist nowhere
    // else, and only for Node (`vscode-languageserver/node`).
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
