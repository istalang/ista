/**
 * What must hold of the frame in either shell, in a real browser, on the playground's fixture
 * program: a held call answered in
 * "to answer", the one position walked back and forward across everything that ran, with the
 * timeline's line and the code following it, a save pressed standing as the replay, a look back
 * pausing the program, and an endless loop stopped while the page stays alive.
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
  canStepBack,
  comesToPause,
  contextStands,
  contextsListed,
  control,
  type DebuggerShown,
  debuggerShows,
  lineStands,
  loopStopped,
  mailLeftToPerson,
  marksDrawn,
  paceLine,
  panel,
  replayLeft,
  runMain,
  saysPaused,
  selected,
  selectedTrack,
  steppedBack,
  steppedForward,
  tabCounts,
  walkedBack,
  walkedForward,
} from './frame-driven.test-kit.ts';
import { placesBack } from './places-walked.test-kit.ts';

const timeout = longTestTimeout;

/** How a shell opens its page for these tests. */
export interface ShellOpened {
  /** The page on the fixture's program, its build taken, nothing run. */
  readonly fixture: () => Promise<Page>;
  /**
   * The lines of code the page marks, each as `line:mark`, wherever this shell shows its code:
   * `24:replay`, `23:ran`. A line the replay did not run is left out. Read as it stands: the
   * marks follow the position once its steps are read, so a test polls it.
   */
  readonly codeMarked: (page: Page) => Promise<readonly string[]>;
  /** The values the page writes beside its lines of code. */
  readonly codeValues: (page: Page) => Promise<readonly string[]>;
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

const play = /^Play: /u;
const replay = /^Replay/u;
const MAIN_RETURNED = 'main, not saved, returned';
const MAIN_WAITING = 'main, not saved, awaiting';
const OF_WELCOME = 'Replay of welcome';
const savedMark = /^welcome.*, saved/u;
/** The first row of the debugger's saves: its number, then what it awaited. */
const firstSave = /^1\s*Awaiting /u;

/** The fixture's `main` run to its end, its mail answered by the person with receipt 7. */
async function ranWithReceipt(page: Page): Promise<void> {
  await mailHeld(page);
  await answeredWithReceipt(page, '7');
  await contextStands(page, MAIN_RETURNED);
}

/** The functions `shown` stood in, innermost first. */
const standsIn = ({ stack }: DebuggerShown): readonly string[] => stack.map(([name]) => name);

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
    expect(await contextsListed(page)).toContain(MAIN_WAITING);

    await answeredWithReceipt(page, '7');
    await contextStands(page, MAIN_RETURNED);
    // Every result says who gave it.
    const calls = await panel(page, 'Calls');
    await calls.getByText('Ok(Receipt{id: 7})').waitFor();
    expect(await calls.getByText('You', { exact: true }).count()).toBe(1);
    // `main` got the receipt's id: the stand-in sent nothing, so `sent()` added none.
    await selected(page, 'main');
    expect((await debuggerShows(page, 'Returned')).variables).toEqual({ id: '7' });
  });

  it('walks back and forward over everything that ran, whatever context ran it', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await ranWithReceipt(page);
    expect((await lineStands(page)).isPresent).toBe(true);

    // Nothing selected: Back goes to the last thing that happened, which `main` did.
    const back = await walkedBack(page);
    const [last] = back;
    expect(last).toMatchObject({
      variablesOf: 'main',
      variables: { id: '7' },
      stack: [['main', 'main.ista:25']],
    });
    // One walk crosses every context: main, the context it awaited, and the one that spawned.
    const stoodIn = new Set(back.flatMap(standsIn));
    expect([...stoodIn]).toEqual(expect.arrayContaining(['main', 'welcome', 'reminder']));
    // `welcome` at the line it awaits its mail on, its values by name.
    const awaiting = back.find(
      ({ stack, variablesOf }) => variablesOf === 'welcome' && stack[0]?.[1] === 'main.ista:18',
    );
    expect(awaiting).toMatchObject({
      variablesOf: 'welcome',
      variables: { to: '"ada@example.com"' },
    });
    expect(await canStepBack(page)).toBe(false);
    expect((await lineStands(page)).isPresent).toBe(false);

    // Forward shows again what Back showed, and past the last place is the present.
    const forward = await walkedForward(page, back.length - 1);
    expect(forward).toEqual(back.toReversed().slice(1));
    await control(page, 'Next line').click();
    await expect.poll(async () => (await lineStands(page)).isPresent).toBe(true);
    expect(await paceLine(page)).not.toContain('Replay');
  });

  it('shows in every panel what had happened by the place looked at, and all of it at the present', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await ranWithReceipt(page);
    // At the present: the call the person answered is kept under what waits, and Calls has it.
    const answered = await panel(page, 'To answer');
    await answered.getByRole('heading', { name: 'Answered' }).waitFor();
    await answered.getByText('Ok(Receipt{id: 7})').waitFor();

    // The first thing that happened: nothing was asked yet, so nothing waits and nothing was answered.
    await walkedBack(page);
    const toAnswer = await panel(page, 'To answer');
    await toAnswer.getByText('Nothing to answer').waitFor();
    expect(await toAnswer.getByRole('heading', { name: 'Answered' }).count()).toBe(0);
    const calls = await panel(page, 'Calls');
    await calls.getByText('No calls yet').waitFor();
    const clock = await panel(page, 'Clock');
    await clock.getByText('Looking back: this is how it stood then.').waitFor();
    expect(await clock.getByRole('button', { name: 'Move', exact: true }).count()).toBe(0);

    // The present again: Calls has what the person answered.
    await control(page, play).click();
    await expect.poll(async () => (await lineStands(page)).isPresent).toBe(true);
    await (await panel(page, 'Calls')).getByText('You', { exact: true }).waitFor();
  });

  it('moves the line of the timeline with each step, and boxes the line of code with its values', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await ranWithReceipt(page);
    const present = await lineStands(page);
    // The last line `main` ran: boxed, the line before it run, with the value it wrote.
    await steppedBack(page);
    const atEnd = await lineStands(page);
    expect(atEnd.isPresent).toBe(false);
    expect(atEnd.left).toBeLessThan(present.left);
    await expect.poll(() => shell.codeMarked(page)).toContain('25:replay');
    await expect.poll(() => shell.codeMarked(page)).toContain('24:ran');
    await expect.poll(() => shell.codeValues(page)).toContain('id = 7');
    // The line it ran before: the box moves with the line of the timeline.
    await steppedBack(page);
    expect((await lineStands(page)).left).toBeLessThan(atEnd.left);
    await expect.poll(() => shell.codeMarked(page)).not.toContain('25:replay');
    await expect
      .poll(async () => (await shell.codeMarked(page)).filter((mark) => mark.endsWith(':replay')))
      .toHaveLength(1);
    await steppedForward(page);
    expect(await lineStands(page)).toEqual(atEnd);
    await expect.poll(() => shell.codeMarked(page)).toContain('25:replay');
  });

  it('selects the context of each place looked at, whatever was selected', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await ranWithReceipt(page);
    await selected(page, 'welcome, ada@example.com');
    const places = await placesBack(page);
    expect(new Set(places.map(({ of }) => of)).size).toBeGreaterThan(2);
    for (const { of, selected: track } of places) {
      expect(track?.startsWith(of), `'${track}' selected in the replay of ${of}`).toBe(true);
    }
    // Another chosen by hand holds where the page stands, and gives way as the place moves.
    await selected(page, 'welcome, ada@example.com');
    expect(await paceLine(page)).toContain('Replay of main');
    await steppedForward(page);
    expect(await selectedTrack(page)).toBe(MAIN_RETURNED);
  });

  it('keeps every past moment drawn to the end of the run, and stands at a save pressed', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    const held = await marksDrawn(page);
    expect(held.some((mark) => savedMark.test(mark))).toBe(true);
    await answeredWithReceipt(page, '7');
    await contextStands(page, MAIN_RETURNED);
    // What was drawn while it waited is drawn still, with what happened since.
    const ended = await marksDrawn(page);
    expect(ended).toEqual(expect.arrayContaining([...held]));
    expect(ended.length).toBeGreaterThan(held.length);

    // A save pressed in the debugger stands as the replay there, as its mark on the timeline does.
    await selected(page, 'welcome, ada@example.com');
    const debugging = await panel(page, 'Debugger');
    await debugging.getByRole('button', { name: firstSave }).click();
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain(OF_WELCOME);
    const stood = await lineStands(page);
    expect(stood.isPresent).toBe(false);
    await expect.poll(() => shell.codeMarked(page)).toContain('18:replay');
    // Forward from a context's last step reaches the next step of another.
    await steppedForward(page);
    await steppedForward(page);
    expect(await paceLine(page)).not.toContain(OF_WELCOME);
    expect((await lineStands(page)).left).toBeGreaterThan(stood.left);
  });

  it('pauses the program as it is looked back at, and looks at the present again at Play', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    // `main` waits for the person's answer: the run is alive, and playing.
    await selected(page, 'main');
    await debuggerShows(page, 'Awaiting');
    expect(await saysPaused(page)).toBe(false);
    // The last thing that happened, whoever did it: the look back is over every context.
    await steppedBack(page);
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain('Replay of ');
    // Looking back pauses: nothing passes while what already ran is read.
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
