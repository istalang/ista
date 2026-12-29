/**
 * A module's document URI (locations.ts): a file's from its path in the project, a std module's
 * with the `.ista` an editor tells its language by, an unsaved buffer's as it is, each read back as
 * the module it stands for.
 *
 * A file's URI is spelled as Node's file URLs spell it (`pathToFileURL`), whatever its folders are
 * named: a client that tells documents apart by their URI's text, and opened one under Node's
 * spelling, is answered under that spelling.
 */

import { pathToFileURL } from 'node:url';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  projectModuleId,
  stdModuleId,
  unnamedModuleId,
} from '../../compiler/program/module-ids.ts';
import { keptDiskFiles } from '../../project/files/disk-files.ts';
import { memoryFiles } from '../../project/files/memory-files.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { projectDocuments } from './locations.ts';

const documents = projectDocuments('/project', () => new Map(), {
  files: keptDiskFiles,
  sideRunner: testSideRunner,
});

describe("a module's document URI", () => {
  it("is a std module's name with `.ista`, a file's URL and a buffer's URI, each read back", () => {
    const json = stdModuleId('json');
    const file = projectModuleId('purchase/main');
    const buffer = unnamedModuleId('untitled:Untitled-1');
    expect(documents.uriOf(json)).toBe('std:json.ista');
    expect(documents.uriOf(file)).toBe(pathToFileURL('/project/purchase/main.ista').href);
    expect(documents.uriOf(buffer)).toBe('untitled:Untitled-1');
    expect(
      [json, file, buffer].map((module) => documents.moduleOf(documents.uriOf(module))),
    ).toEqual([json, file, buffer]);
  });

  it('reads a file URI with a malformed escape as a buffer of that URI, not as a file', () => {
    const uri = 'file:///project/a%zz.ista';
    expect(documents.moduleOf(uri)).toBe(unnamedModuleId(uri));
  });

  it("reads a std module's URI written without `.ista` as that module", () => {
    expect(documents.moduleOf('std:json')).toBe(stdModuleId('json'));
  });
});

/**
 * A folder's name: any printable ASCII but `/` and `\\`, which a project's paths read as a separator
 * on every platform (project/project-files.ts), and no name a path reads as a step (`.`, `..`).
 */
const folderName = fc
  .string({ unit: fc.constantFrom(...printableAscii()), minLength: 1, maxLength: 12 })
  .filter((name) => name !== '.' && name !== '..');

function printableAscii(): readonly string[] {
  const all = Array.from({ length: 0x7f - 0x20 }, (_, index) => String.fromCharCode(0x20 + index));
  return all.filter((character) => character !== '/' && character !== '\\');
}

describe("a file's URI", () => {
  /** The URI of the `main` module of a project held in memory at `root`. */
  function mainUriAt(root: string): string {
    const reading = { files: memoryFiles(new Map()), sideRunner: testSideRunner };
    return projectDocuments(root, () => new Map(), reading).uriOf(projectModuleId('main'));
  }

  // Each a character `vscode-uri` escapes and Node keeps, or the reverse, in a folder's name.
  it.each([..."@!$&'()*+,:;=~"])(
    'is spelled as Node spells it under a folder named with %j',
    (character) => {
      const root = `/play/a${character}b`;
      expect(mainUriAt(root)).toBe(pathToFileURL(`${root}/main.ista`).href);
    },
  );

  it('is spelled as Node spells it, whatever its folder is named, and read back as its module', () => {
    fc.assert(
      fc.property(folderName, (name) => {
        const root = `/play/${name}`;
        const reading = { files: memoryFiles(new Map()), sideRunner: testSideRunner };
        const served = projectDocuments(root, () => new Map(), reading);
        const uri = served.uriOf(projectModuleId('main'));
        expect(uri).toBe(pathToFileURL(`${root}/main.ista`).href);
        expect(served.moduleOf(uri)).toBe(projectModuleId('main'));
      }),
    );
  });
});
