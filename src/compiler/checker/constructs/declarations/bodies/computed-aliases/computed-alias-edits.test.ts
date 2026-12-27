/**
 * A workspace kept open reduces a computed alias's use (§4.6) as a fresh check of the same texts
 * does: an edit to the function's body, or to an annotation it reads, changes the type; an edit
 * elsewhere doesn't run it again to a different answer. A reduction is an entry, and its run reads
 * the checker through entries, so nothing here is said to the editor.
 */

import { expect, it } from 'vitest';
import { testSideRunner } from '../../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../../compile.ts';
import type { Program } from '../../../../../program/program.ts';

/** One runner for every program: a checker takes over only from one whose values ran alike. */
const runner = { run: testSideRunner.run };

const lib = [
  'struct Generated',
  '',
  'fn generatedKeys<R: {}>() -> Type:',
  '  let keys: Array<Type> = []',
  '  for K in keyof(R):',
  '    if annotation<Generated, R, K>() != none: keys.push(Type.literal(K))',
  '  Type.union(keys)',
  '',
  'type GeneratedOf<R: {}>: keyof(R) = generatedKeys<R>()',
  '',
  'struct User:',
  '  @Generated',
  '  id: Int',
  '  name: String',
].join('\n');

const main = [
  "from './lib' import GeneratedOf, User",
  '',
  'fn takeId(key: GeneratedOf<User>): ()',
  'fn takeName(key: GeneratedOf<User>): ()',
  'fn id(): takeId("id")',
  'fn name(): takeName("name")',
].join('\n');

/** The diagnostics of `files`, each by its code and the text it stands at, taking over `previous`'s results. */
function checked(files: Readonly<Record<string, string>>, previous?: Program) {
  const program = stdProgramOf(files, previous, ['main'], runner);
  checkerOf(program, { previous });
  const found = [...diagnose(program).values()]
    .flatMap((each) => each.diagnostics)
    .map(({ code, span }) => `${code} ${main.slice(span.start, span.end)}`)
    .sort();
  return { program, found };
}

/** What a revision of `files` finds after each of `edits` of its `lib`, beside a fresh check. */
function afterEdits(edits: readonly (readonly [before: string, after: string])[]) {
  let files = { lib, main };
  let { program: previous } = checked(files);
  return edits.map(([before, after]) => {
    files = { ...files, lib: files.lib.replace(before, after) };
    const kept = checked(files, previous);
    previous = kept.program;
    return { kept: kept.found, fresh: checked(files).found };
  });
}

const refusedName = '5001 "name"';
const refusedId = '5001 "id"';

it('reduces a use before any edit', () => {
  expect(checked({ lib, main }).found).toEqual([refusedName]);
});

it('computes the type again when an annotation the function reads changes', () => {
  const [annotated, bare] = afterEdits([
    ['  name: String', '  @Generated\n  name: String'],
    ['  @Generated\n  id: Int', '  id: Int'],
  ]);
  expect(annotated).toEqual({ kept: [], fresh: [] });
  expect(bare).toEqual({ kept: [refusedId], fresh: [refusedId] });
});

it("computes the type again when the function's body changes", () => {
  const [inverted, back] = afterEdits([
    ['!= none', '== none'],
    ['== none', '!= none'],
  ]);
  expect(inverted).toEqual({ kept: [refusedId], fresh: [refusedId] });
  expect(back).toEqual({ kept: [refusedName], fresh: [refusedName] });
});

it('keeps the type through an edit that changes nothing it read', () => {
  const [commented] = afterEdits([
    ['struct Generated', '# what a column carries\nstruct Generated'],
  ]);
  expect(commented).toEqual({ kept: [refusedName], fresh: [refusedName] });
});
