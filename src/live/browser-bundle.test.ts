/**
 * What a browser bundle of the runtime library (`@istalang/ista/live`, program.ts) holds, bundled by the
 * build's bundler for the browser, and of what a host in a browser imports besides
 * (examples/hosted-app/host/browser/): the host runtime (`@istalang/ista/runtime`) over a store
 * (`@istalang/ista/store`) on the std's natives (`@istalang/ista/stdlib`), and the canonical JSON text its
 * messages cross as (`@istalang/ista/json`).
 *
 * - Of Node, exactly the built-ins a host must shim already (browser-bundle.test-kit.ts). Anything
 *   more is a new cost of shipping the runtime to a browser, which this test makes a decision.
 * - Of codegen, `@istalang/ista/live` holds no emitter: a built program brings its code. All the
 *   run shares with the code it calls is the calling convention, of which it reads one number, so
 *   a bundler may leave of that module nothing at all, the package's modules having no import
 *   side effects; the test so allows it and no other. The host runtime deploys Definitions too,
 *   which it compiles in-process, so a tab importing it ships the emitter.
 */

import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { bundledForBrowser, shimmedBuiltins } from './browser-bundle.test-kit.ts';

const live = fileURLToPath(new URL('program.ts', import.meta.url));

/**
 * What a host's tab imports: a host runtime over a store, on the std's natives, the JSON text, and
 * the runtime's refusals.
 */
const tab = [
  '../runtime/host/index.ts',
  '../runtime/store.ts',
  '../stdlib/natives.ts',
  '../definition/formats/codec.ts',
  '../runtime/refusal.ts',
].map((entry) => fileURLToPath(new URL(entry, import.meta.url)));

const codegen = fileURLToPath(new URL('../codegen/', import.meta.url));

/** The one module of codegen the run imports. */
const callingConvention = 'calling-convention.ts';

/** The modules of codegen among `modules`, named from its folder. */
const ofCodegen = (modules: readonly string[]): readonly string[] =>
  modules.flatMap((module) => (module.startsWith(codegen) ? [module.slice(codegen.length)] : []));

it('needs of Node exactly the built-ins avsc requires, and of codegen no emitter', {
  timeout: longTestTimeout,
}, async () => {
  const { nodeBuiltins, modules } = await bundledForBrowser(live);
  expect(nodeBuiltins).toEqual(shimmedBuiltins);
  expect(ofCodegen(modules).filter((module) => module !== callingConvention)).toEqual([]);
});

it("needs of Node, for a host's tab, exactly the built-ins avsc requires, and ships the emitter", {
  timeout: longTestTimeout,
}, async () => {
  const { nodeBuiltins, modules } = await bundledForBrowser(tab);
  expect(nodeBuiltins).toEqual(shimmedBuiltins);
  // Which also shows a module of codegen is told from the rest, where the test above finds none.
  expect(ofCodegen(modules)).toContain('emit.ts');
});
