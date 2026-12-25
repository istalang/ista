/** A slash is a regex or a division by the text alone (§3.1). Regex contents, brackets and comments
 * among them, stay opaque. */
import { expect, it } from 'vitest';
import { scannerDiagnostics } from './diagnostics.ts';
import { lexemes, losslessnessViolations, scanText } from './scan.test-kit.ts';

it('scans divisions next to literals and loses only the delimiter escape', () => {
  const source = String.raw`x / /a[ /]\/\d+/im.test(s)`;
  expect(lexemes(scanText(source)).map((t) => [t.kind, t.kind === 'regex' ? t.value : ''])).toEqual(
    [
      ['identifier', ''],
      ['/', ''],
      ['regex', '(?im)a[ /]/\\d+'],
      ['.', ''],
      ['identifier', ''],
      ['(', ''],
      ['identifier', ''],
      [')', ''],
    ],
  );
});

it('keeps adjacent regex items and a division ending its line distinct', () => {
  const source = '[\n  /a/\n  /b/ /\n    count\n]';
  expect(lexemes(scanText(source)).map((t) => t.kind)).toEqual([
    '[',
    'regex',
    'regex',
    '/',
    'identifier',
    ']',
  ]);
});

it.each([
  ['/[/]/', '[/]'],
  ['/[[:digit:]/]/', '[[:digit:]/]'],
  ['/[[:^alpha:]/]/', '[[:^alpha:]/]'],
  ['/[]/]/', '[]/]'],
  ['/[^]/]/', '[^]/]'],
  ['/[[]/', '[[]'],
  ['/[a[:]b/', '[a[:]b'],
  [String.raw`/a\\/`, 'a\\\\'],
  ['/=/', '='],
  ['/}/', '}'],
])('scans %s', (source, value) => {
  expect(lexemes(scanText(source))).toMatchObject([{ kind: 'regex', value }]);
});

it('scans interpolation code with its own slash context', () => {
  expect(scanText('`x${/}/.test(s)}`').tokens[0]).toMatchObject({
    kind: 'template',
    values: [
      {
        tokens: [
          { kind: 'regex', value: '}' },
          { kind: '.' },
          { kind: 'identifier' },
          { kind: '(' },
          { kind: 'identifier' },
          { kind: ')' },
          { kind: 'end' },
        ],
      },
    ],
  });
});

it('diagnoses unsupported flags, duplicated flags and an unterminated pattern', () => {
  expect(scanText('/a/g').diagnostics[0]?.message).toContain('findAll or replaceAll');
  for (const source of ['/a/y', '/a/ii', '/abc\nnext']) {
    expect(scanText(source).diagnostics).toHaveLength(1);
  }
});

const regex = (text: string) => ({ kind: 'regex', text });

it.each([
  // After what ends no operand: an operator, a keyword, an opening bracket, a `,`, any `>`.
  ['a + /x/', ['a', '+', regex('/x/')]],
  ['return /x/', ['return', regex('/x/')]],
  ['f(/x/, /y/)', ['f', '(', regex('/x/'), ',', regex('/y/'), ')']],
  ['a < B > /x/', ['a', '<', 'B', '>', regex('/x/')]],
  ['value<Int> /x/ y', ['value', '<', 'Int', '>', regex('/x/'), 'y']],
  ['x as Array<Int> /2/', ['x', 'as', 'Array', '<', 'Int', '>', regex('/2/')]],
  // After what ends one: a name, a contextual word among them, a literal, a closer, `?`, `!`.
  ['a /x/ b', ['a', '/', 'x', '/', 'b']],
  ['by / 3', ['by', '/', '3']],
  ['x.by / 3', ['x', '.', 'by', '/', '3']],
  ['0..10 by /x/.size', ['0', '..', '10', 'by', '/', 'x', '/', '.', 'size']],
  ['0..10 by (/x/.size)', ['0', '..', '10', 'by', '(', regex('/x/'), '.', 'size', ')']],
  ['(value<Int>) / 2', ['(', 'value', '<', 'Int', '>', ')', '/', '2']],
  [
    'f() / xs[0] / a? / b! / 1',
    ['f', '(', ')', '/', 'xs', '[', '0', ']', '/', 'a', '?', '/', 'b', '!', '/', '1'],
  ],
  ['{ a } / `t` / "s" / true', ['{', 'a', '}', '/', '`t`', '/', '"s"', '/', 'true']],
  // First on its line, whatever stands before it and after it: a division ends its line instead.
  ['xs[12\n/3/]', ['xs', '[', '12', regex('/3/'), ']']],
  ['xs[12\n/ 3/]', ['xs', '[', '12', regex('/ 3/'), ']']],
  ['xs[12 /\n3]', ['xs', '[', '12', '/', '3', ']']],
  ['{\n a\n / b/\n}', ['{', 'a', regex('/ b/'), '}']],
  ['[\n / s/.x\n / t/.y\n]', ['[', regex('/ s/'), '.', 'x', regex('/ t/'), '.', 'y', ']']],
])('reads each slash of %s by the text alone', (source, texts) => {
  const scanned = scanText(source);
  expect(scanned.diagnostics).toEqual([]);
  expect(
    lexemes(scanned).map((token) => {
      const text = source.slice(token.span.start, token.span.end);
      return token.kind === 'regex' ? regex(text) : text;
    }),
  ).toEqual(texts);
});

it.each([
  ['pick<Int> / 2', 'To divide, write the left side in parentheses, as in (pick<Int>) / 2.'],
  ['x as Array<Int> / 2', 'To divide, write the left side in parentheses'],
  ['pick<Array<Int>> / 2', 'To divide, write the left side in parentheses'],
])('says how to divide where the unclosed regex of %s follows a `>`', (source, advice) => {
  const [unclosed] = scanText(source).diagnostics;
  expect(unclosed?.message).toContain(advice);
});

it.each(['total\n/ 2', 'xs[12\n/3]', '[\n  f()\n  / n\n]'])(
  'says to end the line before with the slash where the unclosed regex of %s is first on its line after an operand',
  (source) => {
    const [unclosed] = scanText(source).diagnostics;
    expect(unclosed?.message).toBe(
      'A / first on its line opens a regex literal, which must close with / on the same line. To divide, end the line before with the /, as in total / over 2.',
    );
  },
);

it.each(['const r = /ab', 'pick<Int>\n/ 2', 'a +\n/ 2'])(
  'gives no such advice for the unclosed regex of %s',
  (source) => {
    const [unclosed] = scanText(source).diagnostics;
    expect(unclosed?.message).toBe('A regex literal must close with / on the same line.');
  },
);

it.each(['value<Int> / 2', 'xs[12\n/3]', 'xs[12\n/ 3]', 'a\n/'])(
  'reads %s as a regex nothing closes',
  (source) => {
    const scanned = scanText(source);
    expect(scanned.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      scannerDiagnostics.unterminatedRegex.code,
    ]);
    expect(lexemes(scanned).at(-1)).toMatchObject({ kind: 'regex' });
  },
);

it.each([
  ['`${12 /\n3}`', ['integer', '/', 'integer', 'end']],
  ['`${12\n/ 3/}`', ['integer', 'regex', 'end']],
])('reads a slash on a new line of an interpolation as anywhere: %s', (source, kinds) => {
  const scanned = scanText(source);
  expect(scanned.diagnostics).toEqual([]);
  expect(scanned.tokens[0]).toMatchObject({
    kind: 'template',
    values: [{ tokens: kinds.map((kind) => ({ kind })) }],
  });
});

it('keeps regex content opaque across a template boundary', () => {
  const source = '`${a < B > /[}](#(}/.pattern}` # visible';
  const scanned = scanText(source);
  expect(scanned.diagnostics).toEqual([]);
  expect(losslessnessViolations(scanned)).toEqual([]);
  expect(scanned.comments.map((c) => source.slice(c.span.start, c.span.end))).toEqual([
    '# visible',
  ]);
  const [template] = scanned.tokens;
  expect(
    template?.kind === 'template' && template.values[0]?.tokens.find((t) => t.kind === 'regex'),
  ).toMatchObject({ kind: 'regex', value: '[}](#(}' });
});

it('takes letters glued to the closing slash as flags before validating them', () => {
  const scanned = scanText('value<Int> / x /y');
  expect(scanned.tokens.at(-2)).toMatchObject({ kind: 'regex', value: ' x ' });
  expect(
    scanned.diagnostics.map((diagnostic) =>
      scanned.source.text.slice(diagnostic.span.start, diagnostic.span.end),
    ),
  ).toEqual(['y']);
});
