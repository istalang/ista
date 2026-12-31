/**
 * A form's draft: a value of any type the interface can describe goes into a draft and comes out
 * the same value, whole numbers exact; an empty draft says what is missing instead of guessing.
 */

import { encodeJson } from '@istalang/ista/json';
import type { Typed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { readTime } from '../../../src/stdlib/time/iso-oracle.test-kit.ts';
import fc from '../../../test/fast-check.ts';
import { typedValues } from '../schema/typed.test-kit.ts';
import { draftOf } from './draft.test-kit.ts';
import { emptyDraft, filled } from './draft.ts';

const typed = (schema: Typed['schema']): Typed => ({ schema, types: {} });

describe('a draft', () => {
  it('gives back the value it was made of, of every kind of type', () => {
    fc.assert(
      fc.property(typedValues, ({ typed: type, value }) => {
        const { value: read, problems } = filled(draftOf(value, type), type);
        expect([...problems]).toEqual([]);
        expect(encodeJson(read)).toBe(encodeJson(value));
      }),
    );
  });

  it.each(['toString', 'constructor', '__proto__'])(
    'takes %s as a key of a map and as a field like any other name',
    (name) => {
      const map = typed({ type: 'object', additionalProperties: { type: 'integer' } });
      const entries = {
        kind: 'entries',
        entries: [{ key: name, value: { kind: 'text', text: '1' } }],
      };
      const read = filled(entries as Parameters<typeof filled>[0], map);
      expect([...read.problems]).toEqual([]);
      expect(Object.entries(read.value as object)).toEqual([[name, 1n]]);
      const struct = typed({
        type: 'object',
        properties: { [name]: { type: 'integer' } },
        required: [name],
      });
      expect(filled(draftOf({}, struct), struct).problems.size).toBe(1);
    },
  );

  it('keeps a whole number beyond a JavaScript number as typed', () => {
    const { value } = filled(
      { kind: 'text', text: '123456789012345678901234567890' },
      typed({ type: 'integer' }),
    );
    expect(encodeJson(value)).toBe('123456789012345678901234567890');
  });

  it('takes a Time as the program reads one: ISO 8601, ending in Z or an offset', () => {
    const time = typed({ type: 'string', format: 'time-point' });
    const problemOf = (text: string) => filled({ kind: 'text', text }, time).problems.get('');
    for (const text of [
      '2026-12-29T10:00:00Z',
      '2026-12-29T10:00:00.250+03:30',
      '2026-12-29T10:53:28+00:53:28',
    ]) {
      expect(problemOf(text)).toBeUndefined();
    }
    for (const text of [
      'December 5, 2026',
      '2026-12-29',
      '2026-12-29T10:00:00',
      '2026-13-29T10:00:00Z',
      '',
    ]) {
      expect(problemOf(text)).toBe('A Time, like 2026-12-29T10:00:00Z');
    }
  });

  /** What `Time.parse` (time.ista) answers `Err` to, spelled as a time all the same. */
  it.each([
    ['a day its month has not', '2026-02-30T10:00:00Z'],
    ['an hour past the last', '2026-12-29T24:00:00Z'],
    ['an offset of a day or more', '2026-12-29T10:00:00+24:00'],
  ])('says beside the field that %s is no Time, as the program would', (_what, text) => {
    const time = typed({ type: 'string', format: 'time-point' });
    expect(filled({ kind: 'text', text }, time).problems.get('')).toBe(
      'A Time, like 2026-12-29T10:00:00Z',
    );
  });

  it('takes and refuses any text for a Time as the std’s own reader does', () => {
    const time = typed({ type: 'string', format: 'time-point' });
    const upTo = (most: number, digits = 2) =>
      fc.integer({ min: 0, max: most }).map((part) => String(part).padStart(digits, '0'));
    const year = fc.oneof(
      upTo(9999, 4),
      fc.tuple(fc.constantFrom('+', '-'), upTo(275_761, 6)).map((parts) => parts.join('')),
    );
    const zone = fc.oneof(
      fc.constant('Z'),
      fc
        .tuple(fc.constantFrom('+', '-'), upTo(25), upTo(61))
        .map(([sign, h, m]) => `${sign}${h}:${m}`),
    );
    const texts = fc
      .tuple(year, upTo(13), upTo(32), upTo(24), upTo(60), upTo(60), zone)
      .map(([y, mo, d, h, mi, s, z]) => `${y}-${mo}-${d}T${h}:${mi}:${s}${z}`);
    fc.assert(
      fc.property(texts, (text) => {
        const { problems } = filled({ kind: 'text', text }, time);
        expect({ text, isTaken: problems.size === 0 }).toEqual({
          text,
          isTaken: readTime(text) !== undefined,
        });
      }),
      { numRuns: 2000 },
    );
  });

  it('says what an empty draft lacks, each beside its field', () => {
    const leave = typed({
      type: 'object',
      properties: {
        days: { type: 'integer' },
        half: { type: 'boolean' },
        ratio: { type: 'number' },
      },
      required: ['days', 'half', 'ratio'],
    });
    const { value, problems } = filled(emptyDraft(leave), leave);
    expect(value).toBeUndefined();
    expect(Object.fromEntries(problems)).toEqual({
      days: 'An Int, like 3',
      half: 'Choose true or false',
      ratio: 'A Float, like 2.5',
    });
  });

  it.each([
    ['2.5', 2.5],
    [' -3 ', -3],
    ['1e3', 1000],
    ['.5', 0.5],
  ])('reads %j as a Float', (text, value) => {
    const ratio = typed({ type: 'number' });
    expect(filled({ kind: 'text', text }, ratio).value).toBe(value);
  });

  // `Number` reads each of these; a Float is written in none of them.
  it.each(['0x10', '0b1', '0o7', 'Infinity', '1e', '1_000', ''])('takes %j as no Float', (text) => {
    const ratio = typed({ type: 'number' });
    expect(Object.fromEntries(filled({ kind: 'text', text }, ratio).problems)).toEqual({
      '': 'A Float, like 2.5',
    });
  });

  it('leaves out a field with a default while nothing is typed in it', () => {
    const noted = typed({
      type: 'object',
      properties: { by: { type: 'string' }, note: { type: 'string' } },
      required: ['by'],
    });
    expect(filled(emptyDraft(noted), noted).value).toEqual({ by: '' });
  });

  it.each<[string, unknown]>([
    ['a text of digits and an n', '5n'],
    ['a key of digits and an n', { '7n': 1n }],
    ['a text of digits and an n among whole numbers', ['12n', 12n]],
  ])('gives back %s of a type with no spelling (Json), typed in as JSON', (_what, value) => {
    const json = typed({});
    const { value: read, problems } = filled(draftOf(value, json), json);
    expect([...problems]).toEqual([]);
    expect(encodeJson(read)).toBe(encodeJson(value));
  });

  it('reads an optional left alone as none, and an unchosen enum as a problem', () => {
    expect(
      filled(
        emptyDraft(typed({ anyOf: [{ type: 'string' }, { type: 'null' }] })),
        typed({ anyOf: [{ type: 'string' }, { type: 'null' }] }),
      ).value,
    ).toBeNull();
    const shape = typed({
      oneOf: [{ type: 'object', properties: { _type: { const: 'Square' } }, required: ['_type'] }],
    });
    expect([...filled(emptyDraft(shape), shape).problems.values()]).toEqual(['Choose one']);
  });

  it('refuses a map naming one key twice', () => {
    const map = typed({ type: 'object', additionalProperties: { type: 'integer' } });
    const entry = { key: 'a', value: { kind: 'text', text: '1' } } as const;
    expect([
      ...filled({ kind: 'entries', entries: [entry, entry] }, map).problems.values(),
    ]).toEqual(['The key "a" is there twice']);
  });
});
