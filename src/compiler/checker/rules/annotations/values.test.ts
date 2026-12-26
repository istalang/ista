/**
 * An annotation's value as an open workspace asks for it (§5.5): its checked body and its value
 * are entries apart, the value running the body, so asking for either first gives the same; a
 * value is computed again where a function it calls changed; and a field's is computed once,
 * whatever instances of its struct read it.
 */

import { describe, expect, it } from 'vitest';
import { codesIn } from '../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import { testSideRunner } from '../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../compile.ts';
import { programModule } from '../../../program/modules.ts';
import { idOf } from '../../../program/program.test-kit.ts';
import type { Program } from '../../../program/program.ts';
import type { Checker } from '../../check.ts';
import {
  declarationPlace,
  sharedFormOf,
} from '../../surface/declared/annotations/checked-annotation.ts';
import { checkedValues } from '../computed-values/computed-values.test-kit.ts';

const module = idOf('main');

/** `main`'s struct `Marked`, whose annotations the tests read. */
function markedIn(program: Program) {
  const { items } = programModule(program, module).tree.root;
  const marked = items.find(
    (item) => item.kind === 'StructDeclaration' && item.name.text === 'Marked',
  );
  if (marked?.kind !== 'StructDeclaration') {
    throw new Error('The program declares a struct `Marked`.');
  }
  return marked;
}

/** The first field of each annotation on `main`'s struct, as `checker` computes it: its kind, a primitive's value. */
function firstFieldsOn(checker: Checker, program: Program) {
  const marked = markedIn(program);
  return checker.annotations.of(module, marked, declarationPlace(marked)).map((annotation) => {
    const form = sharedFormOf(annotation);
    const [first] = form?.kind === 'struct' ? form.fields : [];
    return first?.kind === 'primitive' ? first.value : first?.kind;
  });
}

const labelled = (word: string) =>
  [
    'struct Label { text: String, weight: Int = 2 }',
    'struct Hook { run: fn() -> Int }',
    `fn word() -> String: "${word}"`,
    'fn made() -> Marked: Marked{n: 3}',
    '@Label{text: `calc ${word()}`}',
    '@Hook{fn(): made().n}',
    'struct Marked { n: Int }',
  ].join('\n');

describe("an annotation's value in an open workspace", () => {
  it('is the same asked for after its body as before it', () => {
    const asked = (bodiesFirst: boolean) => {
      const program = stdProgramOf({ main: labelled('one') }, undefined, ['main'], testSideRunner);
      const checker = checkerOf(program);
      const bodies = () =>
        (markedIn(program).annotations ?? []).map(
          (annotation) => checker.annotations.bodyOf(module, annotation).result.kind,
        );
      const first = bodiesFirst ? bodies() : firstFieldsOn(checker, program);
      const second = bodiesFirst ? firstFieldsOn(checker, program) : bodies();
      const codes = codesIn(diagnose(program).get(module)?.diagnostics ?? []);
      return { texts: bodiesFirst ? second : first, bodies: bodiesFirst ? first : second, codes };
    };
    expect(asked(true)).toEqual(asked(false));
    expect(asked(true)).toEqual({
      texts: ['calc one', 'function'],
      bodies: ['nominal', 'nominal'],
      codes: [],
    });
  });

  it('is computed again after an edit to a function it calls', () => {
    const before = stdProgramOf({ main: labelled('one') }, undefined, ['main'], testSideRunner);
    expect(firstFieldsOn(checkerOf(before), before)[0]).toBe('calc one');
    const after = stdProgramOf({ main: labelled('two') }, before, ['main'], testSideRunner);
    // As an editor checks an edit: after the snapshot before it, whose entries it takes over.
    const checker = checkerOf(after, { previous: before });
    expect(firstFieldsOn(checker, after)[0]).toBe('calc two');
  });
});

describe("a field's annotation on a generic struct", () => {
  it('is computed by one run, whatever instances read it', () => {
    const { codes, runs, constant } = checkedValues(
      [
        "from '/std/json' import * as json",
        "from '/std/json' import JsonName",
        'struct Box<T>:',
        '  @JsonName{name: "it" + "em"}',
        '  value: T',
        'const ofInt = json.stringify(json.encode(Box{value: 1}))',
        'const ofText = json.stringify(json.encode(Box{value: "s"}))',
      ].join('\n'),
    );
    // The annotation's, and each constant's own.
    expect({ codes, runs }).toEqual({ codes: [], runs: 3 });
    expect([constant('ofInt'), constant('ofText')]).toEqual([
      { kind: 'primitive', value: '{"item":1}' },
      { kind: 'primitive', value: '{"item":"s"}' },
    ]);
  });
});
