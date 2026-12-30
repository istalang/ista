/**
 * What must hold of the frame in either shell, in a real browser, on the playground's fixture
 * program (docs/work/playground/plan.md, "End-to-end, run by the lead"): a held call answered in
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

/** The numbers from `from` down to `to`. */
const countedDown = (from: number, to: number): readonly number[] =>
  Array.from({ length: from - to + 1 }, (_, at) => from - at);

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
    expect(await contextsListed(page)).toContain('main (waiting)');

    await answeredWithReceipt(page, '7');
    await contextStands(page, 'main (returned)');
    // Every result says who gave it (design.md §8).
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
    const steps = back.size;
    expect([...back.keys()]).toEqual(countedDown(steps, 1));
    expect(await control(page, stepBack).isDisabled()).toBe(true);
    expect(await paceLine(page)).toContain('Replay of main');
    // The last step: `main` returning from its last line, `id` the answered receipt's.
    expect(back.get(steps)).toMatchObject({
      steps,
      variablesOf: 'main',
      variables: { id: '7' },
      stack: [['main', 'main.ista:25']],
    });
    // Its first line, inside the library's `log.info`: a library frame has no line of its own.
    const logging = [...back.values()].find(({ stack }) => stack[0]?.[0] === 'info');
    expect(logging).toMatchObject({
      variablesOf: 'main',
      variables: {},
      stack: [
        ['info', 'library'],
        ['main', 'main.ista:23'],
      ],
    });
    // `id` is written once the context's result is in, and at no step before.
    const written = [...back].filter(([, { variables }]) => variables.id !== undefined);
    expect(written.map(([step]) => step)).toEqual(countedDown(steps, steps - written.length + 1));
    expect(written.length).toBeLessThan(steps);

    // Forward shows again what back showed, and past the last step leaves the replay.
    const forward = await walkedForward(page, steps);
    expect([...forward]).toEqual([...back].toReversed().slice(1));
    await steppedForward(page);
    // Entering the replay paused the program, and only Play lets it go on (design.md §2.4).
    expect(await replayLeft(page)).toMatchObject({ pill: 'Paused', variables: { id: '7' } });

    // A saved context: its own record, its variables by name.
    await selected(page, 'welcome("ada@example.com")');
    const welcome = await walkedBack(page);
    expect(welcome.get(welcome.size)).toMatchObject({
      variablesOf: 'welcome',
      variables: { to: '"ada@example.com"', receipt: 'Receipt{id: 7}' },
      stack: [['welcome', 'main.ista:19']],
    });
    const spawning = [...welcome.values()].find(({ stack }) => stack[0]?.[0] === 'spawn<String>');
    expect(spawning).toMatchObject({
      variablesOf: 'welcome',
      variables: { to: '"ada@example.com"' },
      stack: [
        ['spawn<String>', 'library'],
        ['welcome', 'main.ista:17'],
        ['lambda', 'main.ista:24'],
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
    await debuggerShows(page, 'Waiting');
    expect(await saysPaused(page)).toBe(false);
    await steppedBack(page);
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain('Replay of main');
    // Entering a replay pauses (design.md §2.4): nothing passes while what already ran is read.
    const paused = await comesToPause(page);
    await control(page, play).click();
    expect((await replayLeft(page)).pill).toBe('Waiting');
    expect(await paceLine(page)).toContain('Playing');
    expect(paused).toBe(true);
  });

  it('stops an endless loop while the page stays alive', { timeout }, async () => {
    const page = await shell.looping();
    await runMain(page).click();
    // The page answers while the loop spins, says the program is busy, takes the press on Stop
    // and says the run was stopped (design.md §2.2).
    expect(await loopStopped(page)).toEqual({ page: 'answering', saidBusy: true, stopped: true });
  });
}
