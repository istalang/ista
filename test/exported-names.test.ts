/**
 * An exported name means one thing in a phase: two modules of one phase or feature folder that both
 * export `membersOf` give a reader two meanings to tell apart at every import, which reviews caught
 * by hand six times (docs/work/done/type-consumers).
 *
 * - A folder is a phase of the compiler (`src/compiler/<phase>`) or a feature beside it
 *   (`src/<feature>`): across them a name may repeat, since no module imports both sides' internals.
 * - `standing` lists the names declared twice when the rule was written, none of them deliberate:
 *   renaming one deletes it here, and the rule fails on a line no longer needed, so the list only
 *   shrinks.
 * - Tests, test kits, sweeps and benches are left out: a kit's helper may share a test's name.
 * - `byContract` names what a module exports because whoever loads it reads that name: every such
 *   module declares it, and nobody imports it by a path, so a reader has no two meanings to tell.
 */

import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../', import.meta.url);

/** A module's exported declaration, as this codebase writes one: no barrel, no `export { … }`. */
const exported =
  /^export (?:declare )?(?:abstract )?(?:async )?(?:function\*?|const|let|class|interface|type|enum) (?<name>[\w$]+)/gmu;

/** A test, a test kit, a sweep, a bench or a declaration file, which the rule leaves out. */
const leftOut = /\.(?:test|test-kit|sweep|bench|d)\.ts$/u;

/** The names a loader reads of a module it is given (the banner): a panel module's `report`. */
const byContract: ReadonlySet<string> = new Set(['report']);

/** The names declared twice in a folder when the rule was written (the banner). */
const standing: Readonly<Record<string, readonly string[]>> = {
  'src/compiler/checker': [
    'Admits',
    'Analysis',
    'Binding',
    'Bound',
    'Candidate',
    'Conversion',
    'Expansion',
    'FieldSource',
    'Given',
    'Instantiation',
    'Known',
    'LiteralKey',
    'Matching',
    'Met',
    'NamedDeclaration',
    'NestedFunction',
    'Operand',
    'ParametersOf',
    'Part',
    'Relations',
    'Requirement',
    'Scopes',
    'Shape',
    'Signature',
    'Standing',
    'Taking',
    'UsedCode',
    'Written',
    'analyze',
    'calleeRead',
    'candidatesOf',
    'canonical',
    'composed',
    'declaresDefault',
    'defaultCalls',
    'eitherOf',
    'equalityOf',
    'futuresOf',
    'holdsItself',
    'identityOf',
    'implicitCall',
    'instanceOf',
    'instantiated',
    'joinFacts',
    'knownAs',
    'knownOf',
    'mappedFields',
    'memberTaken',
    'membersNamed',
    'originOf',
    'ownParametersOf',
    'reachOf',
    'rowOf',
    'signatureOf',
    'sourcesOf',
    'usesOf',
    'variableOf',
    'withDefaults',
  ],
  'src/compiler/lowering': ['layoutOf'],
  'src/definition': ['ExternSignature', 'JsonType'],
};

/** The folder whose modules share one vocabulary with the module at `path` (the banner). */
function folderOf(path: string): string {
  const [src, feature, phase] = path.split('/');
  return feature === 'compiler' ? `${src}/${feature}/${phase}` : `${src}/${feature}`;
}

/** Each folder's exported names, with the modules declaring each (one module's overloads once). */
function declared(): ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>> {
  const folders = new Map<string, Map<string, Set<string>>>();
  for (const path of globSync('src/**/*.ts', { cwd: root }).filter((each) => !leftOut.test(each))) {
    const names = folders.get(folderOf(path)) ?? new Map<string, Set<string>>();
    folders.set(folderOf(path), names);
    for (const { groups } of readFileSync(new URL(path, root), 'utf8').matchAll(exported)) {
      const name = groups?.name ?? '';
      if (!byContract.has(name)) {
        names.set(name, (names.get(name) ?? new Set()).add(path));
      }
    }
  }
  return folders;
}

describe('an exported name', () => {
  const folders = declared();
  const twice = [...folders].flatMap(([folder, names]) =>
    [...names].flatMap(([name, modules]) => (modules.size > 1 ? [{ folder, name, modules }] : [])),
  );

  it('is read from the sources', () => {
    expect(folders.size).toBeGreaterThan(15);
    expect(folders.get('src/compiler/checker')?.size).toBeGreaterThan(1000);
  });

  it('is declared by one module of its folder', () => {
    expect(
      twice
        .filter(({ folder, name }) => !standing[folder]?.includes(name))
        .map(({ name, modules }) => `${name}: ${[...modules].join(', ')}`),
    ).toEqual([]);
  });

  it('leaves the standing list once it is declared once', () => {
    const still = new Set(twice.map(({ folder, name }) => `${folder} ${name}`));
    expect(
      Object.entries(standing).flatMap(([folder, names]) =>
        names.filter((name) => !still.has(`${folder} ${name}`)).map((name) => `${folder} ${name}`),
      ),
    ).toEqual([]);
  });
});
