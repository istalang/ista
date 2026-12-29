/**
 * What a recording build writes into a Definition (docs/arch/definition.md, "Recording"), and that
 * no other build holds any of it.
 */

import { describe, expect, it } from 'vitest';
import type { Definition } from '../definition/tables/index.ts';
import { validationIssues } from '../definition/validation/index.ts';
import { lines } from './parser/parse.test-kit.ts';
import { builtAs, entryNamed, recordingBuild, statementsOf } from './recording.test-kit.ts';

const main = lines(
  'fn double(n: Int) -> Int:',
  '  let twice = n + n',
  '  twice',
  '',
  'live async fn main() -> Int:',
  '  let total = 0',
  '  for item in [1, 2, 3]:',
  '    total = total + double(item)',
  '  const more = [1, 2].map(fn(n): n + 1)',
  '  while total < 100:',
  '    total = total * 2',
  '  total + more.length()',
);

describe('a recording build', () => {
  const definition = recordingBuild(main);

  it('passes validation', () => {
    expect(validationIssues(definition)).toEqual([]);
  });

  it('begins each statement where it stands, a loop once per pass', () => {
    expect(statementsOf(entryNamed(definition, '/pkg/main.double'), main)).toEqual([
      'let twice = n + n',
      'twice',
    ]);
    expect(statementsOf(entryNamed(definition, '/pkg/main.main'), main)).toEqual([
      'let total = 0',
      // Where it stands, before what it runs over; then as each pass takes its item.
      'for item in [1, 2, 3]:',
      'for item in [1, 2, 3]:',
      'total = total + double(item)',
      'const more = [1, 2].map(fn(n): n + 1)',
      'while total < 100:',
      'total = total * 2',
      'total + more.length()',
    ]);
    expect(statementsOf(entryNamed(definition, '/pkg/main.main.lambda'), main)).toEqual(['n + 1)']);
  });

  it("lists the variables of a function of the person's code, a parameter among them", () => {
    const named = (name: string) =>
      entryNamed(definition, name).variables?.map((variable) => variable.name);
    expect(named('/pkg/main.double')).toEqual(['n', 'twice']);
    expect(named('/pkg/main.main')).toEqual(['total', 'item', 'more']);
  });

  it('marks the calls the person wrote, and no call the language makes', () => {
    const calls = entryNamed(definition, '/pkg/main.main').instructions.flatMap((each) =>
      each.kind === 'call' ? [each.written === true] : [],
    );
    // `iterate`, the cursor's step, `double(item)`, `map(…)`, `more.length()`.
    expect(calls).toEqual([false, false, true, true, true]);
  });

  it("leaves a library's entries as any build has them", () => {
    // An entry's `body` is an index, which the entries added to the person's code move.
    const libraryOf = (built: Definition) =>
      built.functions
        .filter((entry) => !entry.name.startsWith('/pkg/'))
        .map((entry) => ({ ...entry, body: undefined }));
    const plain = new Map(libraryOf(builtAs(main, {})).map((entry) => [entry.name, entry]));
    const library = libraryOf(definition);
    expect(library.length).toBeGreaterThan(0);
    expect(library).toEqual(library.map(({ name }) => plain.get(name)));
  });
});

describe('a recording build of a struct whose field default holds a statement', () => {
  // The default is computed in an entry named after the struct (docs/arch/definition.md, Names),
  // code of the person's as much as a function's body.
  const definition = recordingBuild(
    lines(
      'fn chosen() -> Int: 1',
      'struct Sized { value: Int = if chosen() > 0: 1 else: 2 }',
      'live async fn main() -> Int:',
      '  Sized{}.value',
    ),
  );

  it('passes validation', () => {
    expect(validationIssues(definition)).toEqual([]);
  });

  it('begins a statement only in an entry listing its variables', () => {
    const telling = definition.functions.flatMap((entry) =>
      entry.kind === 'code' && entry.instructions.some(({ kind }) => kind === 'statement')
        ? [{ name: entry.name, listsVariables: entry.variables !== undefined }]
        : [],
    );
    expect(telling.filter(({ listsVariables }) => !listsVariables)).toEqual([]);
  });
});

/** The entries of `definition` holding something only a recording build writes, by name. */
function recordedIn(definition: Definition): string[] {
  return definition.functions.flatMap((entry) => {
    const records =
      entry.kind === 'code' &&
      (entry.variables !== undefined ||
        entry.instructions.some(
          (each) => each.kind === 'statement' || (each.kind === 'call' && 'written' in each),
        ));
    return records ? [entry.name] : [];
  });
}

describe('a build that does not record', () => {
  it('holds no statement, no variable and no call marked', () => {
    expect(recordedIn(builtAs(main, {}))).toEqual([]);
    expect(recordedIn(recordingBuild(main))).toEqual(expect.arrayContaining(['/pkg/main.main']));
  });
});
