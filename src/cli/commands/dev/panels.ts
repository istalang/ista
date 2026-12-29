/**
 * The panels of a project's stand-ins as `ista dev` serves them
 * (docs/work/playground/design.md §3, §4.2): each a module bundled by rolldown from the file its
 * host module names, and the one stylesheet of the page and all of them.
 *
 * - **A panel shares the page's modules,** React and the kit: they stay bare imports in its
 *   bundle, which the page's import map gives its own files of (page/page-outputs.ts), so a
 *   panel's hooks run on the page's React and a context of the page reaches it. rolldown's
 *   `esmExternalRequirePlugin`, not plain `external`: a CommonJS library a panel bundles asks for
 *   React by `require`, which plain `external` leaves as a call a browser has no function for.
 * - **Bundled when first asked for, and again once a file it read changed** (`changed`): the
 *   files are stamped as they are read, so an edit during a bundle still shows. A panel nobody
 *   opened costs nothing.
 * - **A bundle that fails is a module that throws its error,** so it reaches the panel's own
 *   place in the page by the way any load error does.
 * - **One stylesheet,** Tailwind's, compiled from the page's own source over the page's classes
 *   and those of every panel bundled so far. A sheet per panel would outrank the page's own
 *   rules (a later `.hidden` over its `sm:block`). Whatever in a panel's sources could be a class
 *   name is given to Tailwind, which drops what is none: its own scanner is a native part the
 *   package would have to ship per platform, and found the same utilities over the examples.
 * - The stylesheet holds a panel's classes only once that panel is bundled, so a page asks for
 *   the panel first and the stylesheet after (page/local-addresses.ts `stylesheet`).
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { esmExternalRequirePlugin } from 'rolldown/plugins';
import { compile } from 'tailwindcss';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import type { PageOutputs } from '../../../playground/page/page-outputs.ts';
import { diskStamp } from '../../../project/files/disk-files.ts';

/** A panel bundled: its module's text, and each file it read with its stamp as it was read. */
interface Bundled {
  readonly code: string;
  readonly read: ReadonlyMap<string, string>;
  /** Whatever in its sources could be a class name. */
  readonly candidates: readonly string[];
  /** Whether it didn't bundle, its code a module that throws why. */
  readonly failed: boolean;
}

const between = /[\s"'`]+/u;

/** Every piece of `source` a class name could be: what stands between spaces and quotes. */
const candidatesOf = (source: string): readonly string[] =>
  source.split(between).filter((piece) => piece !== '');

/** A module that throws `message` as it loads. */
const throwing = (message: string): string => `throw new Error(${JSON.stringify(message)});\n`;

/** The module at `file` bundled, the modules named `shared` left as imports. */
async function bundled(file: string, shared: readonly string[]): Promise<Bundled> {
  const read = new Map<string, string>([[file, diskStamp(file)]]);
  const candidates: string[] = [];
  try {
    const bundle = await rolldown({
      input: file,
      platform: 'browser',
      // A panel is built as the page was, whatever the project's own tsconfig asks of its code.
      tsconfig: false,
      logLevel: 'silent',
      transform: {
        jsx: { runtime: 'automatic', development: false },
        define: { 'process.env.NODE_ENV': '"production"' },
      },
      plugins: [
        {
          name: 'ista-dev-panel-sources',
          transform: (code, id) => {
            // An id of rolldown's own making, never a file's, begins with a null character.
            if (!id.startsWith('\0')) {
              read.set(id, diskStamp(id));
              candidates.push(...candidatesOf(code));
            }
          },
        },
        esmExternalRequirePlugin({ external: [...shared] }),
      ],
    });
    try {
      const { output } = await bundle.generate({
        format: 'esm',
        codeSplitting: false,
        sourcemap: 'inline',
      });
      return { code: output[0].code, read, candidates, failed: false };
    } finally {
      await bundle.close();
    }
  } catch (error) {
    return { code: throwing(thrownMessage(error)), read, candidates, failed: true };
  }
}

const required = createRequire(import.meta.url);

/** The stylesheet a Tailwind import names, among the toolchain's own packages. */
function stylesheetNamed(id: string, base: string) {
  const path = required.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id, {
    paths: [base],
  });
  return Promise.resolve({ path, base: dirname(path), content: readFileSync(path, 'utf8') });
}

export class Panels {
  readonly #page: PageOutputs;
  /** Each panel's file, by its key (page/local-addresses.ts `panelKey`). */
  readonly #files = new Map<string, string>();
  readonly #bundles = new Map<string, Promise<Bundled>>();
  #compiler: ReturnType<typeof compile> | undefined;

  /** The panels of a page that told `page` of itself. */
  constructor(page: PageOutputs) {
    this.#page = page;
  }

  /** The panel keyed `key` is the module at the address `page`; one that is no file's is none here. */
  listed(key: string, page: string): void {
    const file = URL.parse(page)?.protocol === 'file:' ? fileURLToPath(page) : undefined;
    if (file !== undefined && this.#files.get(key) !== file) {
      this.#files.set(key, file);
      this.#bundles.delete(key);
    }
  }

  /** The module of the panel keyed `key`, bundled; undefined for a panel nobody listed. */
  module(key: string): Promise<string> | undefined {
    const file = this.#files.get(key);
    if (file === undefined) {
      return undefined;
    }
    let bundle = this.#bundles.get(key);
    if (bundle === undefined) {
      bundle = bundled(file, Object.keys(this.#page.imports));
      this.#bundles.set(key, bundle);
    }
    return bundle.then(({ code }) => code);
  }

  /** The one stylesheet, over the page's classes and those of every panel bundled so far. */
  async stylesheet(): Promise<string> {
    this.#compiler ??= compile(this.#page.styles, {
      base: dirname(required.resolve('tailwindcss/package.json')),
      loadStylesheet: stylesheetNamed,
    });
    const [compiler, ...bundles] = await Promise.all([this.#compiler, ...this.#bundles.values()]);
    return compiler.build([
      ...this.#page.classes,
      ...bundles.flatMap(({ candidates }) => candidates),
    ]);
  }

  /** Every file a bundled panel read: what its bundle is of. */
  async read(): Promise<readonly string[]> {
    const bundles = await Promise.all(this.#bundles.values());
    return bundles.flatMap(({ read }) => [...read.keys()]);
  }

  /**
   * The keys of the bundled panels a file of which stands otherwise than as it was read, each
   * dropped, to be bundled again when next asked for.
   */
  async changed(): Promise<readonly string[]> {
    const bundles = await Promise.all(
      [...this.#bundles].map(async ([key, bundle]) => [key, bundle, await bundle] as const),
    );
    // A bundle that failed is of what it read and of what it asked for and didn't find, which
    // rolldown tells nobody (an import of a file not made yet): it counts as changed at every
    // ask, so it is tried again whenever anything moved, never kept as a good one is.
    const changed = bundles.filter(
      ([, , { read, failed }]) =>
        failed || [...read].some(([file, stamp]) => diskStamp(file) !== stamp),
    );
    for (const [key, bundle] of changed) {
      // One asked for again meanwhile is another bundle, of the files as they now stand.
      if (this.#bundles.get(key) === bundle) {
        this.#bundles.delete(key);
      }
    }
    return changed.map(([key]) => key);
  }
}
