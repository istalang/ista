/**
 * What must hold of the frame in either shell, in a real browser, on the playground's fixture
 * program: a held call answered in
 * "to answer", the debugger stepping through a real record, a replay pausing the program, and an
 * endless loop stopped while the page stays alive.
 *
 * Each shell's test file registers these with how it opens its page (`bothShellsTests`), beside
 * the tests of what is its own: the frame is one, so what it must do is said once. Like a sweep,
 * this kit registers tests; frame-driven.test-kit.ts drives and reads the page.
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import {
  answeredWithReceipt,
  comesToPause,
  contextStands,
  contextsListed,
  control,
  debuggerShows,
  loopStopped,
  mailLeftToPerson,
  paceLine,
  panel,
  replayLeft,
  runMain,
  saysPaused,
  selected,
  steppedBack,
  steppedForward,
  tabCounts,
  walkedBack,
  walkedForward,
} from './frame-driven.test-kit.ts';

const timeout = longTestTimeout;

/** How a shell opens its page for these tests. */
export interface ShellOpened {
  /** The page on the fixture's program, its build taken, nothing run. */
  readonly fixture: () => Promise<Page>;
  /** The page on a program whose `main` loops without end, its build taken, nothing run. */
  readonly looping: () => Promise<Page>;
}

/** The fixture's `main` started with its mail left for the person, the call counted on its tab. */
async function mailHeld(page: Page): Promise<void> {
  await mailLeftToPerson(page);
  await runMain(page).click();
  // The tab counts the call with its panel unmounted.
  await tabCounts(page, 'To answer', 1);
}

const stepBack = /^Step back through /u;
const play = /^Play: /u;
const replay = /^Replay, step \d+ of \d+$/u;

/** Registers the tests of what the frame must do in either shell, on pages opened by `shell`. */
export function bothShellsTests(shell: ShellOpened): void {
  it('answers a held call in "to answer", and the program goes on with the answer', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    expect(await paceLine(page)).toContain('Waiting for you: Mail to ada@example.com');
    const toAnswer = await panel(page, 'To answer');
    await toAnswer.getByText('("ada@example.com", "Welcome")').waitFor();
    expect(await contextsListed(page)).toContain('main (awaiting)');

    await answeredWithReceipt(page, '7');
    await contextStands(page, 'main (returned)');
    // Every result says who gave it.
    const calls = await panel(page, 'Calls');
    await calls.getByText('Ok(Receipt{id: 7})').waitFor();
    expect(await calls.getByText('You', { exact: true }).count()).toBe(1);
    // `main` got the receipt's id: the stand-in sent nothing, so `sent()` added none.
    await selected(page, 'main');
    expect((await debuggerShows(page, 'Returned')).variables).toEqual({ id: '7' });
  });

  it('steps the debugger back and forward through the record of main and of a saved context', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    await answeredWithReceipt(page, '7');
    await contextStands(page, 'main (returned)');

    await selected(page, 'main');
    const back = await walkedBack(page);
    const lines = [...back.keys()];
    // Each press went to an earlier line, until none was kept.
    expect(lines).toEqual(lines.toSorted((first, second) => second - first));
    expect(lines.length).toBeGreaterThan(2);
    expect(await control(page, stepBack).isDisabled()).toBe(true);
    expect(await paceLine(page)).toContain('Replay of main');
    // A replay stands on lines of the person's code alone: never inside a library's frame.
    expect([...back.values()].filter(({ stack }) => stack[0]?.[1] === 'library std')).toEqual([]);
    // The last line of `main`, `id` the answered receipt's.
    expect(back.values().next().value).toMatchObject({
      variablesOf: 'main',
      variables: { id: '7' },
      stack: [['main', 'main.ista:25']],
    });
    // The block `delegate` runs: the library's frames it was called through, then `main` under them.
    const inBlock = [...back.values()].find(({ stack }) => stack[0]?.[0] === 'block in welcome');
    expect(inBlock?.stack.slice(1, -1).map(([, whose]) => whose)).toEqual(
      inBlock?.stack.slice(1, -1).map(() => 'library std'),
    );
    expect(inBlock?.stack.at(-1)).toEqual(['main', 'main.ista:24']);
    // `id` is written once the context's result is in, and at no line before.
    const written = [...back].filter(([, { variables }]) => variables.id !== undefined);
    expect(written.map(([step]) => step)).toEqual(lines.slice(0, written.length));
    expect(written.length).toBeLessThan(lines.length);

    // Forward shows again what back showed, a line at each press, and past the last leaves the replay.
    const forward = await walkedForward(page, lines.length - 1);
    expect([...forward]).toEqual([...back].toReversed().slice(1));
    await steppedForward(page);
    // Entering the replay paused the program, and only Play lets it go on.
    expect(await replayLeft(page)).toMatchObject({ pill: 'Paused', variables: { id: '7' } });

    // A saved context: its own record, its variables by name.
    await selected(page, 'welcome, ada@example.com');
    const welcome = await walkedBack(page);
    expect(welcome.values().next().value).toMatchObject({
      variablesOf: 'welcome',
      variables: { to: '"ada@example.com"' },
      stack: [['welcome', 'main.ista:19']],
    });
    // Its first line, before its first save: the block of `main` that called it is under it.
    const spawning = [...welcome.values()].find(({ stack }) => stack[0]?.[1] === 'main.ista:17');
    expect(spawning).toMatchObject({
      variablesOf: 'welcome',
      variables: { to: '"ada@example.com"' },
      stack: [
        ['welcome', 'main.ista:17'],
        ['block in main', 'main.ista:24'],
      ],
    });
    expect(spawning?.variables.receipt).toBeUndefined();
  });

  it('pauses the program as a replay is entered, and leaves the replay at Play', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    // `main` waits for the person's answer: the run is alive, and playing.
    await selected(page, 'main');
    await debuggerShows(page, 'Awaiting');
    expect(await saysPaused(page)).toBe(false);
    await steppedBack(page);
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain('Replay of main');
    // Entering a replay pauses: nothing passes while what already ran is read.
    const paused = await comesToPause(page);
    await control(page, play).click();
    expect((await replayLeft(page)).pill).toBe('Awaiting');
    expect(await paceLine(page)).toContain('Playing');
    expect(paused).toBe(true);
  });

  it('stops an endless loop while the page stays alive', { timeout }, async () => {
    const page = await shell.looping();
    await runMain(page).click();
    // The page answers while the loop spins, says the program is busy, takes the press on Stop
    // and says the run was stopped.
    expect(await loopStopped(page)).toEqual({ page: 'answering', saidBusy: true, stopped: true });
  });
}
