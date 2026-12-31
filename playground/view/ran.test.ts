/**
 * The tree of what a run started (ran.ts): how each stands as it is drawn, and what hiding the
 * returned leaves.
 */

import { contextOf, type EventOf } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { hasReturned, nothingShown, ranTree, standingState, standingWords } from './ran.ts';

type Standing = EventOf<'start' | 'context'>;

const start = (state: Standing['state']): EventOf<'start'> => ({
  kind: 'start',
  name: 'main',
  function: '/pkg/main.main()',
  isMain: true,
  state,
  waits: [],
});

const context = (
  name: string,
  state: Standing['state'],
  parent: EventOf<'context'>['parent'],
): EventOf<'context'> => ({
  kind: 'context',
  name,
  function: '/pkg/main.work',
  state,
  waits: [],
  parent,
});

const tree = (contexts: readonly EventOf<'context'>[], state: Standing['state'] = 'waiting') => ({
  starts: new Map([['main', start(state)]]),
  contexts: new Map(contexts.map((each) => [each.name, each])),
});

const names = (nodes: ReturnType<typeof ranTree>) =>
  nodes.map(
    ({ ran, depth }) => `${'  '.repeat(depth)}${'start' in ran ? ran.start : contextOf(ran)}`,
  );

describe('the tree of what ran', () => {
  const ran = tree([
    context('order', 'returned', { start: 'main' }),
    context('order/1', 'waiting', { context: 'order' }),
    context('mail', 'returned', { start: 'main' }),
    context('own#1', 'resting', undefined),
  ]);

  it('lists each context under what made it, one a person started beside the starts', () => {
    expect(names(ranTree(ran))).toEqual(['main', '  order', '    order/1', '  mail', 'own#1']);
  });

  it('hides what returned, but what still has something shown under it', () => {
    expect(names(ranTree(ran, hasReturned))).toEqual(['main', '  order', '    order/1', 'own#1']);
  });

  it('keeps the one selected, though it returned', () => {
    expect(names(ranTree(ran, hasReturned, { context: 'mail' }))).toContain('  mail');
  });

  it('hides a returned start with all under it returned', () => {
    const over = tree([context('mail', 'returned', { start: 'main' })], 'returned');
    expect(ranTree(over, hasReturned)).toEqual([]);
  });

  it('says all of it is hidden where hiding leaves nothing, never that nothing ran', () => {
    const over = tree([context('mail', 'returned', { start: 'main' })], 'returned');
    expect(ranTree(over, hasReturned)).toEqual([]);
    expect(nothingShown(over, 'Nothing has run yet')).toBe(
      'Everything has returned, and is hidden',
    );
    const none = { starts: new Map(), contexts: new Map() };
    expect(nothingShown(none, 'Nothing has run yet')).toBe('Nothing has run yet');
  });
});

describe('how something that ran stands, as drawn', () => {
  it.each([
    ['running', false, 'running'],
    ['waiting', false, 'waiting'],
    ['resting', false, 'waiting'],
    ['resting', true, 'ended'],
    ['waiting', true, 'ended'],
    ['unsettled', true, 'ended'],
    ['returned', true, 'returned'],
    ['failed', true, 'failed'],
  ] as const)('%s, its run ended %s, is %s', (state, ended, drawn) => {
    expect(standingState(start(state), ended)).toBe(drawn);
  });
});

describe('what never returned, its run ended', () => {
  const stopped = { how: 'stopped' } as const;
  const wait = {
    kind: 'timer',
    timer: 1,
    until: 1,
    since: 0,
    site: undefined,
    waypoint: undefined,
  } as const;

  it('is said with what it was doing: a loop stopped before any await was running', () => {
    expect(standingWords(start('unsettled'), stopped)).toBe('running, ended');
    expect(standingWords({ ...start('unsettled'), waits: [wait] }, stopped)).toBe(
      'awaiting, ended',
    );
    expect(standingWords(context('rests', 'resting', undefined), { how: 'finished' })).toBe(
      'awaiting, ended',
    );
  });
});
