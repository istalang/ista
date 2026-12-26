/**
 * The value consumers that read a value's fields, items and keys through types/traits/fields/
 * (docs/work/done/type-consumers/plan.md, B): none reads a meet's or a difference's kind, nor takes a
 * type apart around the folder, since a kind check a consumer forgets compiles to a silent no.
 * Opt-in: a consumer is guarded once listed here; raw kinds stay legitimate where the folder and
 * the engine read them (architecture.md, Decisions).
 *
 * And an answer of the engine (`types/type/answers.ts`) is read by that module's readers alone
 * (plan, A): what it says is keyed by a symbol no other module can name, which the compiler holds,
 * and no production module compares one with an interned constant, which this file holds, since a
 * comparison reads the same thing and is wrong of an answer handed on with more beside it. A test
 * of the engine's own questions compares with the constants, which they return.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');

/** The guarded consumers: files, or folders whose every production module is guarded. */
const consumers = [
  'src/compiler/checker/lookup',
  'src/compiler/checker/constructs/patterns/walk/taking/covers.ts',
  'src/compiler/checker/constructs/patterns/walk/selecting/members.ts',
  'src/compiler/checker/constructs/patterns/walk/selecting/named-members.ts',
  'src/editor/language-service/completion/places/member.ts',
  'src/compiler/checker/rules/flow/build',
  'src/compiler/checker/constructs/expressions/literals/tuples.ts',
  'src/compiler/checker/rules/computation/forms.ts',
];

/** What a guarded consumer never reads: a meet's or a difference's kind, or a raw layout helper. */
const raw = [
  /'meet'/u,
  /'difference'/u,
  /\bmeet:/u,
  /\bdifference:/u,
  /\btupleElements\(/u,
  /\bguaranteedTypesOf\(/u,
  /\bouterLayoutOf\(/u,
];

/** A test, a test kit or a sweep, which the guard leaves out. */
const testModule = /\.(?:test|test-kit|sweep)\.ts$/u;

/** The production modules under `path`. */
function modulesUnder(path: string): readonly string[] {
  const full = join(root, path);
  if (!statSync(full).isDirectory()) {
    return [path];
  }
  return readdirSync(full, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !testModule.test(name))
    .map((name) => relative(root, join(full, name)));
}

describe('the value consumers read through types/traits/fields/', () => {
  it.each(consumers.flatMap(modulesUnder))('%s reads no meet or difference apart', (module) => {
    const text = readFileSync(join(root, module), 'utf8');
    expect(raw.filter((pattern) => pattern.test(text)).map(String)).toEqual([]);
  });
});

/** An answer compared with one of the interned constants, by `===`, `!==` or a `case`. */
const comparedAnswer =
  /[!=]==\s*(?:yes|no|pending|budget)Answer\b|\b(?:yes|no|pending|budget)Answer\s*[!=]==|\bcase\s+(?:yes|no|pending|budget)Answer\b/u;

describe("an answer is read through answers.ts's readers", () => {
  const answers = 'src/compiler/checker/types/type/answers.ts';
  const modules = modulesUnder('src').filter((module) => module !== answers);

  it.each([
    'if (answer === yesAnswer) {',
    'return each.open !== budgetAnswer;',
    'pendingAnswer === met',
    'case noAnswer:',
  ])('catches %j', (spelling) => {
    expect(comparedAnswer.test(spelling)).toBe(true);
  });

  it('reads the production modules it checks', () => {
    expect(modules.length).toBeGreaterThan(1000);
  });

  it('is compared with a constant by no production module', () => {
    expect(
      modules.filter((module) => comparedAnswer.test(readFileSync(join(root, module), 'utf8'))),
    ).toEqual([]);
  });
});
