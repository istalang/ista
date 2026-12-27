/**
 * Cycles no table on them answers (cycles.ts): a cut standing for one, the path a cycle was found
 * by, whose cycle a member lies on, and a cycle found before something was thrown through its
 * entries.
 */

import { describe, expect, it } from 'vitest';
import { Unreachable } from '../../unreachable.ts';
import { Entries, type EntryTable } from './index.ts';

/** `plain` has no stand-in; `cutter` cuts what it computes, standing for a cycle through `plain`. */
function tables(reads: Readonly<Record<string, readonly string[]>>) {
  const entries = new Entries<string>();
  const cutBy: string[] = [];
  const ask = (key: string) => (key.startsWith('cut') ? cutter : plain).get(key);
  const read = (key: string) => (reads[key] ?? []).map(ask).join('');
  const plain: EntryTable<string, string, string> = entries.table<string, string>({
    name: 'plain',
    compute: (key) => `${key}(${read(key)})`,
  });
  const cutter: EntryTable<string, string, string> = entries.table<string, string>({
    name: 'cutter',
    compute: (key) =>
      entries.cutting(
        () => `${key}[${read(key)}]`,
        () => {
          cutBy.push(key);
          return `${key}!`;
        },
      ),
    cyclic: { standIn: (key) => `${key}?` },
  });
  return { entries, plain, cutter, cutBy };
}

describe('a cut', () => {
  it('answers for an entry with no stand-in reached again beneath it, a member of that cycle', () => {
    const { plain, cutter } = tables({ a: ['cut'], cut: ['b'], b: ['a'] });
    // `a` goes on computing with the cut's answer; the cut, on a cycle, answers its stand-in after.
    expect(plain.get('a')).toBe('a(cut?)');
    expect(cutter.onCycle('cut')).toBe(true);
    expect(cutter.get('cut')).toBe('cut?');
    expect(plain.onCycle('a')).toBe(true);
  });

  it('leaves a cycle among what it computes itself a broken invariant', () => {
    const { cutter } = tables({ cut: ['a'], a: ['b'], b: ['a'] });
    expect(() => cutter.get('cut')).toThrow(Unreachable);
  });

  it('is the innermost one started after the entry reached', () => {
    const { plain, cutter, cutBy } = tables({
      a: ['cutOuter'],
      cutOuter: ['cutInner'],
      cutInner: ['a'],
    });
    // The outer one, between them, is a member as any entry on the cycle is.
    expect(plain.get('a')).toBe('a(cutOuter?)');
    expect(cutBy).toEqual(['cutInner']);
    expect([cutter.onCycle('cutInner'), cutter.onCycle('cutOuter')]).toEqual([true, true]);
  });

  it('computes without a cycle as if it were not there', () => {
    const { cutter } = tables({ cut: ['a'], a: ['b'] });
    expect(cutter.get('cut')).toBe('cut[a(b())]');
    expect(cutter.onCycle('cut')).toBe(false);
  });
});

describe("a cycle's path", () => {
  it('is what a member reaches itself through, whichever member was entered first', () => {
    const reads = { cutA: ['x'], x: ['cutB'], cutB: ['cutA'] };
    const pathFrom = (first: string) => {
      const { plain, cutter } = tables(reads);
      (first.startsWith('cut') ? cutter : plain).get(first);
      return cutter.cycleOf('cutA').map(({ table, key }) => `${table}:${String(key)}`);
    };
    const path = ['plain:x', 'cutter:cutB'];
    expect([pathFrom('cutA'), pathFrom('x'), pathFrom('cutB')]).toEqual([path, path, path]);
  });

  it('is none for an entry on no cycle', () => {
    const { cutter } = tables({ cut: ['a'] });
    cutter.get('cut');
    expect(cutter.cycleOf('cut')).toEqual([]);
  });
});

describe('a cycle a table owns', () => {
  it('is reported by no other member, those reached through an earlier member neither', () => {
    const entries = new Entries<string>();
    const reported: string[] = [];
    const reads: Readonly<Record<string, readonly string[]>> = {
      root: ['first', 'second'],
      first: ['root'],
      second: ['first'],
      alone: ['alone'],
    };
    const ask = (key: string): string => (key === 'root' ? owning : members).get(key);
    const members: EntryTable<string, string, string> = entries.table<string, string>({
      name: 'members',
      compute: (key) => (reads[key] ?? []).map(ask).join(''),
      cyclic: { standIn: () => '', reportMember: (key) => reported.push(key) },
    });
    const owning: EntryTable<string, string, string> = entries.table<string, string>({
      name: 'owning',
      compute: (key) => (reads[key] ?? []).map(ask).join(''),
      cyclic: { standIn: () => '', owns: true, reportMember: (key) => reported.push(key) },
    });
    owning.get('root');
    members.get('alone');
    // `second` reached `first`, done but open, which reached `root`: one cycle, the owner's, which
    // reports itself; a cycle holding no owner is its members' to report.
    expect(reported).toEqual(['root', 'alone']);
  });
});

describe('a cycle found before a throw', () => {
  it("is still its catcher's: the entry catching it is a member", () => {
    const entries = new Entries<string>();
    const outer: EntryTable<string, string, string> = entries.table<string, string>({
      name: 'outer',
      compute: (key) => catching.get(key),
      cyclic: { standIn: () => 'outer?' },
    });
    const catching: EntryTable<string, string, string> = entries.table<string, string>({
      name: 'catching',
      compute: (key) => {
        try {
          return throwing.get(key);
        } catch {
          return entries.onCycle() ? 'cyclic' : 'plain';
        }
      },
      cyclic: { standIn: () => 'catching?' },
    });
    const throwing: EntryTable<string, string, string> = entries.table<string, string>({
      name: 'throwing',
      compute: (key) => {
        outer.get(key);
        throw new Error('given up');
      },
    });
    outer.get('k');
    expect(catching.onCycle('k')).toBe(true);
    expect(catching.get('k')).toBe('catching?');
  });
});
