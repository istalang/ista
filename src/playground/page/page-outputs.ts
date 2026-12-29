/**
 * What the page's build writes beside the page for `ista dev`, which bundles each panel apart from
 * it: the files' names and formats, in their one home. The page's build (the `playground/`
 * workspace) writes through it and `ista dev` reads through it, and the package can't import the
 * workspace, so the home is here.
 *
 * - `importmap.json`: an import map, each module a panel shares with the page (React, the kit) to
 *   the page's file of it, so a panel's bundle keeps those imports bare.
 * - `react-exports.json`: each shared module's name to its export names. React is CommonJS, so
 *   an ES module standing for it has to be written with its names known.
 * - `classes.txt`: the page's class names, one per line, for the one stylesheet built over the
 *   page's and the panels'.
 * - `styles.css`: the page's stylesheet as Tailwind reads it, its imports of its own files
 *   written out and `@import "tailwindcss"` kept. `ista dev` compiles the one stylesheet from it,
 *   so a panel's class reads the page's own tokens; the built `page.css` holds the page's classes
 *   alone, and a second sheet for a panel's would outrank them (a later `.hidden` over the
 *   page's `sm:block`).
 */

/** The page's own files, by what each is. */
export const pageFiles = {
  page: 'index.html',
  script: 'page.js',
  stylesheet: 'page.css',
} as const;

/** What the page tells `ista dev` of itself. */
export interface PageOutputs {
  /** Each module a panel shares with the page, to the page's file of it. */
  readonly imports: Readonly<Record<string, string>>;
  /** Each shared module's export names. */
  readonly sharedExports: Readonly<Record<string, readonly string[]>>;
  /** The page's class names. */
  readonly classes: readonly string[];
  /** The page's stylesheet as Tailwind reads it. */
  readonly styles: string;
}

const files = {
  imports: 'importmap.json',
  sharedExports: 'react-exports.json',
  classes: 'classes.txt',
  styles: 'styles.css',
} as const satisfies Record<keyof PageOutputs, string>;

/** `outputs` as the files a build writes: each file's name to its text. */
export function writtenPageOutputs(outputs: PageOutputs): Readonly<Record<string, string>> {
  return {
    [files.imports]: JSON.stringify({ imports: outputs.imports }),
    [files.sharedExports]: JSON.stringify(outputs.sharedExports),
    [files.classes]: outputs.classes.join('\n'),
    [files.styles]: outputs.styles,
  };
}

/** The stylesheet's source of a page whose build wrote none: Tailwind alone. */
const tailwindAlone = '@import "tailwindcss";';

/**
 * The outputs a build wrote, each file's text read by its name through `read`, which gives
 * undefined for a file that isn't there: only the stylesheet's source may be absent.
 */
export function readPageOutputs(read: (file: string) => string | undefined): PageOutputs {
  const written = (file: string): string => {
    const text = read(file);
    if (text === undefined) {
      throw new Error(`The built page holds no ${file}.`);
    }
    return text;
  };
  const { imports } = JSON.parse(written(files.imports)) as Pick<PageOutputs, 'imports'>;
  return {
    imports,
    sharedExports: JSON.parse(written(files.sharedExports)) as PageOutputs['sharedExports'],
    classes: written(files.classes)
      .split('\n')
      .filter((name) => name !== ''),
    styles: read(files.styles) ?? tailwindAlone,
  };
}
