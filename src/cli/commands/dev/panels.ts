/**
 * The panels of a project's stand-ins as `ista dev` serves them
 * (docs/arch/playground-plugins.md): each a module bundled by rolldown from the file its
 * host module names, and the one stylesheet of the page and all of them.
 *
 * - **A panel shares the page's modules,** React and the kit: they stay bare imports in its
 *   bundle, which the page's import map gives its own files of (page/page-outputs.ts), so a
 *   panel's hooks run on the page's React and a context of the page reaches it. rolldown's
 *   `esmExternalRequirePlugin`, not plain `external`: a CommonJS library a panel bundles asks for
 *   React by `require`, which plain `external` leaves as a call a browser has no function for.
 * - **A package the page shares is taken through the modules it shares, or as types:** any other
 *   module of it would be a second copy of the package in the page, the toolchain's whole entry
 *   (megabytes, and `process` read as it loads) or a second React, which nothing but the failure
 *   in a browser told. So such an import is refused where the panel is bundled, with what to
 *   import instead. A type's import is gone before anything is resolved, and is free.
 * - **Bundled when first asked for, and again once a file it read may have changed**
 *   (`changed`), by the files seam's one rule of what still stands as it was read
 *   (project/project-files.ts `readings`): rolldown reads the files itself, so each is noted in
 *   a reading as it is read, and an edit during a bundle still shows. A panel is told changed
 *   only where its module is another, so the page loads none again for a file written as it
 *   was. A panel nobody opened costs nothing.
 * - **A bundle that fails is a module that throws its error,** so it reaches the panel's own
 *   place in the page by the way any load error does. It stands as a good one does, while all it
 *   read and all it looked for and didn't find stand: where an import leads nowhere, the place it
 *   names and the folder that would hold it are noted as asked (`missed`), so the file made there
 *   mends the panel, and nothing is bundled again while nothing moved.
 *   Rejected: a failed bundle never current, bundled again at every look at the disk, one every
 *   two seconds for as long as a panel stays broken.
 * - **One stylesheet,** Tailwind's, compiled from the page's own source over the page's classes
 *   and those of every panel bundled so far. A sheet per panel would outrank the page's own
 *   rules (a later `.hidden` over its `sm:block`).
 * - **Class names are found one way** (`candidatesOf`), in the page's built scripts and HTML and in a
 *   panel's sources alike: whatever could be a class name is given to Tailwind, which drops what
 *   is none. Tailwind's own scanner is a native part the package would have to ship per
 *   platform, and found the same utilities over the examples; a list the page's build wrote
 *   with it was a second reader, of other files than the page holds.
 * - The stylesheet holds a panel's classes only once that panel is bundled, so a page asks for
 *   the panel first and the stylesheet after (page/local/local-addresses.ts `stylesheet`).
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { esmExternalRequirePlugin } from 'rolldown/plugins';
import { compile } from 'tailwindcss';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import type { PageOutputs } from '../../../playground/page/page-outputs.ts';
import { diskFiles } from '../../../project/files/disk-files.ts';
import type { Readings } from '../../../project/project-files.ts';

/** A panel bundled: its module's text, and each file it asked for, noted as it was asked. */
interface Bundled {
  /** Its module, one that throws why where it didn't bundle. */
  readonly code: string;
  /** Every path it asked of, found or not. */
  readonly read: Readings['paths'];
  /** Whether all of them stand as they were asked. */
  readonly isCurrent: Readings['isCurrent'];
  /** Whatever in its sources could be a class name. */
  readonly candidates: readonly string[];
}

const between = /[\s"'`]+/u;

/** Every piece of `source` a class name could be: what stands between spaces and quotes. */
const candidatesOf = (source: string): readonly string[] =>
  source.split(between).filter((piece) => piece !== '');

/** A module that throws `message` as it loads. */
const throwing = (message: string): string => `throw new Error(${JSON.stringify(message)});\n`;

const scoped = /^@[^/]+\/[^/]+/u;
const unscoped = /^[^./][^/]*/u;

/** The package a bare import names, `@scope/name` or `name`; none for a path. */
const packageOf = (source: string): string | undefined =>
  (source.startsWith('@') ? scoped : unscoped).exec(source)?.[0];

/**
 * Why a panel may not import `source`, where it is a module the page does not share of a package
 * it shares; undefined for any other import.
 */
function refusal(source: string, shared: readonly string[]): string | undefined {
  const named = packageOf(source);
  const ofPackage = shared.filter((each) => packageOf(each) === named);
  if (named === undefined || ofPackage.length === 0 || shared.includes(source)) {
    return undefined;
  }
  const offered = ofPackage.map((each) => `'${each}'`).join(', ');
  return `A panel cannot import a value from '${source}': the page shares ${offered} of that package, and any other module of it would be a second copy in the page. Take the value from there, or the type alone with 'import type'.`;
}

const stackBegins = /\n\s+at /u;

/** The folder of packages a folder may hold, and the deepest a project's files lie. */
const installed = 'node_modules';
const relativeOrRooted = /^\.{1,2}(?:[\\/]|$)/u;

/**
 * Where the import of `source` by the file `importer` looked and found nothing: a change at one
 * of them is what may mend it. A file's is the place it names and the folder holding it, which
 * an ending the import left out is made in; a package's is its folder among each folder of
 * installed packages from the importer's up.
 */
function missed(source: string, importer: string): readonly string[] {
  const from = dirname(importer);
  if (relativeOrRooted.test(source) || isAbsolute(source)) {
    const place = resolve(from, source);
    return [place, dirname(place)];
  }
  const [first = '', second = ''] = source.split('/');
  const named = first.startsWith('@') ? join(first, second) : first;
  const folders: string[] = [];
  for (let folder = from; dirname(folder) !== folder; folder = dirname(folder)) {
    folders.push(join(folder, installed, named));
  }
  return folders;
}

/** The module at `file` bundled, the modules named `shared` left as imports. */
async function bundled(file: string, shared: readonly string[]): Promise<Bundled> {
  const reading = diskFiles.readings();
  reading.note(file);
  const candidates: string[] = [];
  const made = (code: string): Bundled => ({
    code,
    read: reading.paths,
    isCurrent: reading.isCurrent,
    candidates,
  });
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
          async resolveId(source, importer, options) {
            const by = importer ?? file;
            const why = refusal(source, shared);
            if (why !== undefined) {
              this.error(`${why} Imported by ${by}.`);
            }
            if ((await this.resolve(source, importer, { ...options, skipSelf: true })) === null) {
              missed(source, by).forEach(reading.note);
            }
          },
          transform: (code, id) => {
            // An id of rolldown's own making, never a file's, begins with a null character.
            if (!id.startsWith('\0')) {
              reading.note(id);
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
      return made(output[0].code);
    } finally {
      await bundle.close();
    }
  } catch (error) {
    // A refusal of this module's own is told by rolldown with the stack it was thrown at.
    const [said = ''] = thrownMessage(error).split(stackBegins);
    return made(throwing(said));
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
  /** Each panel's file, by its key (page/local/local-addresses.ts `panelKey`). */
  readonly #files = new Map<string, string>();
  readonly #bundles = new Map<string, Promise<Bundled>>();
  /** Whatever in the page's own built texts could be a class name. */
  readonly #pageCandidates: readonly string[];
  #compiler: ReturnType<typeof compile> | undefined;

  /**
   * The panels of a page that told `page` of itself, `texts` what it was built into that may
   * hold a class name: its scripts and its HTML.
   */
  constructor(page: PageOutputs, texts: readonly string[]) {
    this.#page = page;
    this.#pageCandidates = [...new Set(texts.flatMap(candidatesOf))];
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
      ...this.#pageCandidates,
      ...bundles.flatMap(({ candidates }) => candidates),
    ]);
  }

  /** Every file a bundled panel read: what its bundle is of. */
  async read(): Promise<readonly string[]> {
    const bundles = await Promise.all(this.#bundles.values());
    return bundles.flatMap(({ read }) => read());
  }

  /**
   * The keys of the bundled panels whose module is another now: each whose files may stand
   * otherwise than as they were read is bundled again, and told only where its module changed.
   */
  async changed(): Promise<readonly string[]> {
    const bundles = await Promise.all(
      [...this.#bundles].map(async ([key, bundle]) => [key, bundle, await bundle] as const),
    );
    const stale = bundles.filter(([, , { isCurrent }]) => !isCurrent());
    const changed = await Promise.all(
      stale.map(async ([key, bundle, { code }]) => {
        // One asked for again meanwhile is another bundle, of the files as they now stand.
        if (this.#bundles.get(key) === bundle) {
          this.#bundles.delete(key);
        }
        // A reading is not current either while a file of it is too new to tell its next
        // change (files/disk-files.ts `DiskStamps`), and a file may be written as it was: the
        // module itself says whether the page has another to load.
        return (await this.module(key)) === code ? [] : [key];
      }),
    );
    return changed.flat();
  }
}
