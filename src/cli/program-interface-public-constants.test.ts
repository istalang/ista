/**
 * What `--public-consts` exports with nothing named: every public top-level constant that can be
 * exported whole, so a host finds what is its own by type (a playground's plug-ins); and a
 * constant holding `Json`, a union whose own codec writes whichever member it holds.
 */

import { describe, expect, it } from 'vitest';
import { built } from './program-interface.test-kit.ts';

const main = `from '/std/json' import Json

struct Home { left: Int }
struct Away { left: Int }
struct Table { name: String, default: Json }

fn other() -> Int: 0

const users = Table{name: "users", default: ["rows": [1, "two", none], "kept": true]}
const empty = Table{name: "empty", default: none}
const limit = 3
const _hidden = 4
const either: Home | Away = Away{left: 1}
`;

const holding = `struct Page { title: String, render: fn() -> Int }
struct Home { left: Int }
struct Away { left: Int }

fn other() -> Int: 0
fn shown() -> Int: 1
fn unreached() -> Int: 2

const page = Page{title: "home", render: shown}
const either: Home | Away = Away{left: unreached()}
`;

const mistaken = 'fn other() -> Int: 0\nconst fine = 1\nconst broken: Int = "no"\n';

/** The keys of the constants `args` export of `main`, or the run that refused. */
async function exportedBy(...args: string[]) {
  const written = await built({ 'main.ista': main }, '--start', 'other', ...args);
  return 'constants' in written ? Object.keys(written.constants) : written;
}

describe('a constant holding Json', () => {
  it('is exported as the JSON it holds, a none among it', async () => {
    const written = await built({ 'main.ista': main }, '--start', 'other', '--const', 'users');
    expect(written).toMatchObject({
      constants: {
        '/pkg/main.users': {
          value: { name: 'users', default: { rows: [1, 'two', null], kept: true } },
        },
      },
    });
  });

  it('is exported where all it holds is none', async () => {
    const written = await built({ 'main.ista': main }, '--start', 'other', '--const', 'empty');
    expect(written).toMatchObject({
      constants: { '/pkg/main.empty': { value: { name: 'empty', default: null } } },
    });
  });
});

describe('every public constant, none named', () => {
  it('is each that can be exported, no private one', async () => {
    expect(await exportedBy('--public-consts')).toEqual([
      '/pkg/main.empty',
      '/pkg/main.limit',
      '/pkg/main.users',
    ]);
  });

  it('holds a private one that is named besides', async () => {
    expect(await exportedBy('--public-consts', '--const', '_hidden')).toEqual([
      '/pkg/main._hidden',
      '/pkg/main.empty',
      '/pkg/main.limit',
      '/pkg/main.users',
    ]);
  });

  it('still refuses a named one that cannot be exported', async () => {
    expect(await exportedBy('--public-consts', '--const', 'either')).toMatchObject({
      code: 1,
      err: expect.stringContaining('this part needs a JSON form') as string,
    });
  });

  it('leaves out one holding a mistake, which stops the build only when named', async () => {
    const args = ['--start', 'other', '--public-consts'];
    const written = await built({ 'main.ista': mistaken }, ...args);
    expect('constants' in written ? Object.keys(written.constants) : written).toEqual([
      '/pkg/main.fine',
    ]);
    expect(await built({ 'main.ista': mistaken }, ...args, '--const', 'broken')).toMatchObject({
      code: 1,
    });
  });

  it('keeps a function one holds as a start, and none of one left out', async () => {
    const written = await built({ 'main.ista': holding }, '--start', 'other', '--public-consts');
    expect(written).toMatchObject({
      constants: { '/pkg/main.page': { value: { title: 'home', render: '/pkg/main.shown()' } } },
    });
    expect('starts' in written ? written.starts.map(({ key }) => key) : written).toEqual([
      '/pkg/main.other()',
      '/pkg/main.shown()',
    ]);
  });

  it('exports none where it is not asked for', async () => {
    expect(await exportedBy()).toEqual([]);
  });
});
