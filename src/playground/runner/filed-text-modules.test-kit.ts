/**
 * A runner's import with each text module read from a file: for a test of a large program run
 * under a test runner that reads every frame's own address at every stack read. The runner imports
 * its program from an address holding its whole text (`textModuleAddress`), over a megabyte for a
 * program with a library, and vitest's stack hook decodes that address per frame, per stack: two
 * thirds of such a run (the ORM shop's 39 s, 13 s from a file). The text keeps the name it gave
 * itself, so its frames read as they do in a page.
 * Rejected: the runtime reading its stack past a host's `Error.prepareStackTrace`, which would
 * leave a panic's stack unmapped in every test; a `blob:` address, which Node imports none of.
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { textAtModuleAddress } from '../../foundation/language/names/module-addresses.ts';
import { hashText } from '../../foundation/language/values/hashes.ts';
import { type ModuleImport, platformImport } from '../../runtime/host/boundary/module-import.ts';

/** `imported`, a text module's text written into `folder` once and imported from its file. */
export function filedTextModules(
  folder: string,
  imported: ModuleImport = platformImport,
): ModuleImport {
  return (url) => {
    const text = textAtModuleAddress(url);
    if (text === undefined) {
      return imported(url);
    }
    const file = join(folder, `text-module-${hashText(text)}.mjs`);
    writeFileSync(file, text);
    return imported(pathToFileURL(file).href);
  };
}
