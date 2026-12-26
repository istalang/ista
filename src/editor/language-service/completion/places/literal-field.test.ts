/**
 * Completion inside a struct literal's braces offers exactly the fields it may set: a
 * corpus literal naming its type, emptied, offers fields which, each written in with a value that
 * fits any field, leave none unknown, missing or given twice.
 */

import { describe, expect, it } from 'vitest';
import { sweptByNight } from '../../../../../test/conformance/harness/sample.ts';
import { invalidPrograms, runPrograms } from '../../../../../test/conformance/harness/tree.ts';
import { longTestTimeout } from '../../../../../test/timeouts.ts';
import { checkProgram } from '../../../../compiler/checker/wiring/program/program-checking.ts';
import { isIndented } from '../../../../compiler/syntax/expressions/indented-literals.ts';
import type { FieldsLiteral } from '../../../../compiler/syntax/expressions/structs/index.ts';
import { spanIn } from '../../../../compiler/syntax/tree/positions.ts';
import { nodesUnder } from '../../../../compiler/syntax/tree/traversal.ts';
import {
  completedAt,
  type MainProgram,
  mainProgram,
  programAt,
} from '../../language-service.test-kit.ts';
import { completionsAt } from '../index.ts';

/**
 * A field unknown to the literal's type (5013), one left without a value (5014), or one given twice
 * (5015).
 */
const fieldMistakes = new Set([5013, 5014, 5015]);

interface LiteralSite {
  /** The corpus program it is of. */
  readonly name: string;
  readonly main: MainProgram;
  readonly literal: FieldsLiteral & { readonly type: NonNullable<FieldsLiteral['type']> };
}

/**
 * What the fields offered in `site`'s literal, emptied, leave wrong when each is written in: the
 * codes of the field mistakes reported in the literal.
 */
function fieldMistakesOf({ main, literal }: LiteralSite): readonly number[] {
  const { tree } = main;
  const { text } = tree.source;
  const { start, end } = spanIn(tree, literal.span);
  const open = text.indexOf('{', spanIn(tree, literal.type.span).end) + 1;
  const close = end - 1;
  const emptied = mainProgram(`${text.slice(0, open)}${text.slice(close)}`);
  const offered = completionsAt(emptied.program, emptied.module, open, { trigger: '{' }).items;
  const items = offered
    .filter(({ kind }) => kind === 'field')
    .map(({ name }) => `${name}: panic("")`)
    .join(', ');
  const probed = mainProgram(`${text.slice(0, open)}${items}${text.slice(close)}`);
  const probedEnd = open + items.length + 1;
  return checkProgram(probed.program)
    .diagnosticsOf(probed.module)
    .filter(
      ({ code, span }) => fieldMistakes.has(code) && start <= span.start && span.end <= probedEnd,
    )
    .map(({ code }) => code);
}

/**
 * The literals of `main` naming their type, written in braces, closed: an indented block (§3.2)
 * writes the same literal with no brace to empty.
 */
function literalSites(name: string, main: MainProgram): readonly LiteralSite[] {
  const { tree } = main;
  return nodesUnder(tree, tree.root).flatMap((node) => {
    const isLiteral = node.kind === 'StructLiteral' || node.kind === 'NewStructLiteral';
    if (!isLiteral || node.type === undefined || isIndented(node)) {
      return [];
    }
    const closed = tree.source.text.charAt(spanIn(tree, node.span).end - 1) === '}';
    return closed ? [{ name, main, literal: { ...node, type: node.type } }] : [];
  });
}

/** Where `site` stands, for a failure to name: its program and its literal's offset. */
function siteText({ name, main, literal }: LiteralSite): string {
  return `${name}@${spanIn(main.tree, literal.span).start}`;
}

/** One in how many of the corpus's struct literals a day's run checks: some thirty of them. */
const literalsSampledOneIn = 60;

describe('field completion offers exactly what a literal may set', () => {
  const corpusSites = [...runPrograms, ...invalidPrograms].flatMap(({ name, text }) =>
    literalSites(name, mainProgram(text)),
  );

  it.each(
    sweptByNight(corpusSites, siteText, literalsSampledOneIn).map(
      (sites, at) => [at + 1, sites] as const,
    ),
  )('in the struct literals of the corpus (piece %i)', { timeout: longTestTimeout }, (_, sites) => {
    expect(
      sites.flatMap((site) => fieldMistakesOf(site).map((code) => `${siteText(site)}: ${code}`)),
    ).toEqual([]);
  });

  it("leaves out a one-field struct's field once an item gives it by position", () => {
    const fieldsOffered = (...lines: readonly string[]) =>
      completedAt('struct Box:', '  value: Int', ...lines)
        .filter(({ kind }) => kind === 'field')
        .map(({ name }) => name);
    expect(fieldsOffered('fn t(v: Int):', '  let b = Box{5, ‸}', '  0')).toEqual([]);
    expect(fieldsOffered('fn t(v: Int):', '  let b = Box{(v), ‸}', '  0')).toEqual([]);
    expect(fieldsOffered('fn t(v: Int):', '  let b = Box{‸}', '  0')).toEqual(['value']);
  });

  it("offers the fields an assignment's struct target may take apart (§4.5)", () => {
    // A target takes no spread (§4.5), so it offers its fields and the variables they shorthand.
    const offered = (...lines: readonly string[]) =>
      completedAt(
        'struct Pair:',
        '  name: String',
        '  second: Int',
        'fn t(s: Pair):',
        '  let name = ""',
        ...lines,
      ).map(({ kind, name }) => `${kind} ${name}`);
    expect(offered('  Pair{na‸} = s')).toEqual(['variable name', 'field name', 'field second']);
    expect(offered('  struct { name, ‸ } = s')).toEqual(['field second']);
    expect(offered('  (struct { ‸ }, _) = (s, 1)')).toEqual([
      'variable name',
      'field name',
      'field second',
    ]);
  });

  it("offers a one-field struct's unnamed value as an operand's start: no statement's word", () => {
    const words = completedAt(
      'struct Box:',
      '  value: Int',
      'fn t(v: Int):',
      '  let b = Box{‸}',
      '  0',
    )
      .filter(({ kind }) => kind === 'keyword')
      .map(({ name }) => name);
    expect(words).toEqual(expect.arrayContaining(['if', 'true', 'none']));
    expect(words).not.toEqual(expect.arrayContaining(['return']));
    expect(words).not.toEqual(expect.arrayContaining(['import']));
    expect(words).not.toEqual(expect.arrayContaining(['let']));
  });
});

describe("completion at a struct literal's item offers `for` where a struct comprehension may stand", () => {
  const offersFor = (...lines: readonly string[]) => {
    const declared = ['struct Pair:', '  first: Int', '  second: Int', 'fn t(q: Pair) -> Pair:'];
    return completedAt(...declared, ...lines).some(
      ({ name, kind }) => name === 'for' && kind === 'keyword',
    );
  };

  it("offers it at an indented value's last entry", () => {
    expect(offersFor('  const p: Pair =', '    first: 1', '    ‸', '  p')).toBe(true);
  });

  it.each([
    ['an entry with entries below', '  const p: Pair =', '    ‸', '    second: 2', '  p'],
    ['an entry beside a spread', '  const p: Pair =', '    ...q', '    ‸', '  p'],
    [
      'an entry after every field given',
      '  const p: Pair =',
      '    first: 1',
      '    second: 2',
      '    ‸',
      '  p',
    ],
    ["an indented map's key", '  const m: Map<String, Int> =', '    "a": 1', '    ‸', '  q'],
    ["braces, whose list after `{` and `,` is the fields'", '  Pair{first: 1, ‸}'],
    ["an anonymous struct's braces", '  const id = 1', '  const s = struct{id, ‸}', '  q'],
  ])("doesn't offer it at %s", (_place, ...lines) => {
    expect(offersFor(...lines)).toBe(false);
  });

  it('offers nothing after a struct comprehension, the last item', () => {
    const declared = ['struct Pair:', '  first: Int', '  second: Int', 'fn t(q: Pair) -> Pair:'];
    const braces = programAt(...declared, '  Pair{for K in keyof(Pair): [K]: 1, ‸}');
    const indented = programAt(
      ...declared,
      '  const p: Pair =',
      '    for K in keyof(Pair): [K]: 1',
      '    ‸',
      '  p',
    );
    for (const { program, module, offset } of [braces, indented]) {
      expect(completionsAt(program, module, offset).items).toEqual([]);
    }
  });
});
