/**
 * What must hold of the frame in either shell, in a real browser, on the playground's fixture
 * program: a held call answered in
 * "to answer", the one position moved across everything that ran, by keys and by a drag, with the
 * timeline's line and the code following it, the steps by button and by key, a save pressed
 * standing as the replay, a breakpoint stopped at in the margin of the code, a look back pausing the program, and an endless loop stopped while the
 * page stays alive.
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
  type DebuggerShown,
  debuggerShows,
  firstPlace,
  lineHandle,
  lineStands,
  mailLeftToPerson,
  marksDrawn,
  movedBack,
  movedOn,
  paceLine,
  panel,
  placeLooked,
  ready,
  replayLeft,
  runMain,
  saysPaused,
  selected,
  selectedTrack,
  stepped,
  steppedByKey,
  tabCounts,
  walkedBack,
  walkedOn,
} from './frame-driven.test-kit.ts';
import { draggedTo } from './line-dragged.test-kit.ts';
import { loopStopped } from './loop-stopped.test-kit.ts';
import { placesBack } from './places-walked.test-kit.ts';
import { topButton } from './top-button.test-kit.ts';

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
  /** Presses the margin of the line `line` of the program, where a breakpoint is set or taken away. */
  readonly marginPressed: (page: Page, line: number) => Promise<void>;
  /** The lines of code with a breakpoint, as the page draws them. */
  readonly breakpoints: (page: Page) => Promise<readonly string[]>;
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
const toTheEnd = /^To the end: /u;
const stepOver = /^Step over: /u;
const phone = { width: 390, height: 700 };
/** How long a page takes to draw itself at another size, in milliseconds. */
const settled = 500;
const replay = /^Replay/u;
const MAIN_RETURNED = 'main, not saved, returned';
const MAIN_WAITING = 'main, not saved, awaiting';
const OF_WELCOME = 'Replaywelcome';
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

  it('moves its line back and on over everything that ran, whatever context ran it', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await ranWithReceipt(page);
    expect((await lineStands(page)).isPresent).toBe(true);

    // The present is where `main` returned: before it, the line it awaited `welcome` on.
    const back = await walkedBack(page);
    expect(back.map(({ stack }) => stack)).toContainEqual([['main', 'main.ista:24']]);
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
    expect((await lineStands(page)).isPresent).toBe(false);

    // The way on shows the same again, and the last place is the present.
    const on = await walkedOn(page, back.length - 1);
    expect(on).toEqual(back.toReversed().slice(1));
    await lineHandle(page).press('ArrowRight');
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
    // The line `main` ran before its last: boxed, the line before it run.
    await stepped(page, 'Step back');
    const before = await lineStands(page);
    expect(before.isPresent).toBe(false);
    expect(before.left).toBeLessThan(present.left);
    await expect.poll(() => shell.codeMarked(page)).toContain('24:replay');
    await expect.poll(() => shell.codeMarked(page)).toContain('23:ran');
    // The line before that: the box moves with the line of the timeline.
    await stepped(page, 'Step back');
    expect((await lineStands(page)).left).toBeLessThan(before.left);
    await expect.poll(() => shell.codeMarked(page)).toContain('23:replay');
    expect((await shell.codeMarked(page)).filter((mark) => mark.endsWith(':replay'))).toHaveLength(
      1,
    );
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
    expect(await paceLine(page)).toContain('Replaymain');
    await movedOn(page);
    expect(await selectedTrack(page)).toBe(MAIN_RETURNED);
  });

  it('keeps every past moment drawn to the end of the run, and stands at a save pressed', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    // How things stand is told before the moments it comes of: the marks are waited for.
    await expect
      .poll(async () => (await marksDrawn(page)).some((mark) => savedMark.test(mark)))
      .toBe(true);
    const held = await marksDrawn(page);
    await answeredWithReceipt(page, '7');
    await contextStands(page, MAIN_RETURNED);
    // What was drawn while it waited is drawn still, with what happened since.
    await expect.poll(async () => (await marksDrawn(page)).length).toBeGreaterThan(held.length);
    expect(await marksDrawn(page)).toEqual(expect.arrayContaining([...held]));

    // A save pressed in the debugger stands as the replay there, as its mark on the timeline does.
    await selected(page, 'welcome, ada@example.com');
    const debugging = await panel(page, 'Debugger');
    await debugging.getByRole('button', { name: firstSave }).click();
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain(OF_WELCOME);
    const stood = await lineStands(page);
    expect(stood.isPresent).toBe(false);
    await expect.poll(() => shell.codeMarked(page)).toContain('18:replay');
    // From a context's last line there, the next context's is another's, and later.
    await stepped(page, 'Next context');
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
    await movedBack(page);
    await debuggerShows(page, replay);
    expect(await paceLine(page)).toContain('Replay');
    // Looking back pauses: nothing passes while what already ran is read.
    const paused = await comesToPause(page);
    await control(page, play).click();
    expect((await replayLeft(page)).pill).toBe('Awaiting');
    expect(await paceLine(page)).toContain('Playing');
    expect(paused).toBe(true);
  });

  it('steps by the keys in the past and at the end, and stops at what waits for the person', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    await selected(page, 'main');
    // A control says what it does and its key, inside the frame.
    await control(page, stepOver).hover();
    await page.locator('[data-ista-frame]').getByRole('tooltip', { name: stepOver }).waitFor();
    // `main` awaits `welcome`, which waits for the person: over has nowhere to go, and says so.
    const panels = page.getByRole('main');
    const before = await panels.boundingBox();
    await page.keyboard.press('F10');
    await page.getByText('The step stopped: ').waitFor();
    // Said over the page, which stays where the eye had it.
    expect(await panels.boundingBox()).toEqual(before);
    expect(await comesToPause(page)).toBe(true);
    expect((await lineStands(page)).isPresent).toBe(true);
    expect(await selectedTrack(page)).toBe(MAIN_WAITING);
    // Back over its own lines alone, then on over them.
    await steppedByKey(page, 'Shift+F10');
    await expect.poll(() => shell.codeMarked(page)).toContain('23:replay');
    expect(await selectedTrack(page)).toBe(MAIN_WAITING);
    expect(await page.getByText('The step stopped: ').count()).toBe(0);
    // The line stood on stays in sight as the page gets as small as a phone.
    const size = page.viewportSize();
    await page.setViewportSize(phone);
    // There the code or the panels are shown, one at a time.
    await page.getByRole('radio', { name: 'Code' }).click();
    await page.waitForTimeout(settled);
    expect(await shell.codeMarked(page)).toContain('23:replay');
    await page.setViewportSize(size ?? phone);
    await steppedByKey(page, 'F10');
    await expect.poll(() => shell.codeMarked(page)).toContain('24:replay');

    // The place stood on is before the mail was asked, and To answer is of the place: the call is
    // answered at the present. Answered, the same step lets it through, and `welcome` runs meanwhile.
    await control(page, toTheEnd).click();
    await expect.poll(async () => (await lineStands(page)).isPresent).toBe(true);
    // The end is the last context's place; `main` is selected again, which covers the call.
    await selected(page, 'main');
    await answeredWithReceipt(page, '7');
    expect(await paceLine(page)).not.toContain('Playing');
    // At the present a step looks at no other place: the program goes on to where it leads.
    await page.keyboard.press('F10');
    await contextStands(page, 'welcome, ada@example.com, returned');
    await contextStands(page, MAIN_RETURNED);
    expect(await selectedTrack(page)).toBe(MAIN_RETURNED);
  });

  it('stops at a breakpoint, plays on to the next, and keeps them over a reload', {
    timeout,
  }, async () => {
    const page = await shell.fixture();
    // The blank line above `welcome`'s first statement gives way to it.
    await shell.marginPressed(page, 16);
    await expect.poll(() => shell.breakpoints(page)).toEqual(['17']);
    await shell.marginPressed(page, 25);
    await expect.poll(() => shell.breakpoints(page)).toEqual(['17', '25']);
    await runMain(page).click();
    await debuggerShows(page, 'At a breakpoint');
    await expect.poll(() => shell.codeMarked(page)).toContain('17:replay');
    expect(await selectedTrack(page)).toContain('welcome');
    const { stack } = await debuggerShows(page, 'At a breakpoint');
    expect(stack[0]?.[1]).toBe('main.ista:17');

    // On to the next, which nothing has come to yet: the program runs until it does.
    await control(page, play).click();
    await expect.poll(() => shell.codeMarked(page)).toContain('25:replay');
    expect(await selectedTrack(page)).toContain('main');

    // One taken away and the other switched off, in the debugger's list, no more is stopped at.
    const debugging = await panel(page, 'Debugger');
    await debugging.getByRole('button', { name: 'Remove the breakpoint at main.ista:17' }).click();
    await expect.poll(() => shell.breakpoints(page)).toEqual(['25']);
    const switchOf25 = debugging.getByRole('button', { name: 'Stop at main.ista:25' });
    await switchOf25.click();
    await expect.poll(() => switchOf25.getAttribute('aria-pressed')).toBe('false');
    // The local shell's run goes on past a reload: `main` runs again once it is stopped.
    await topButton(page, 'Stop').click();
    await page.reload();
    await ready(page);
    await expect.poll(() => shell.breakpoints(page)).toEqual(['25']);
    await runMain(page).click();
    // The local shell's page stands where the run before stopped until this one begins.
    await expect.poll(() => paceLine(page)).not.toContain('At a breakpoint');
    await contextStands(page, MAIN_RETURNED);
    expect(await paceLine(page)).not.toContain('At a breakpoint');
  });

  it('drags the line over what ran, runs nothing, and goes to the end', { timeout }, async () => {
    const page = await shell.fixture();
    await mailHeld(page);
    const present = await lineStands(page);
    const listed = await contextsListed(page);
    const first = await firstPlace(page);
    await draggedTo(page, 0);
    await expect.poll(() => placeLooked(page)).toBe(first);
    // It snaps to a line, whose context is selected as the drag comes to it.
    await draggedTo(page, present.left / 2);
    await expect.poll(async () => (await lineStands(page)).left).toBeGreaterThan(0);
    const halfway = await lineStands(page);
    expect(halfway.left).toBeLessThan(present.left);
    const of = (await paceLine(page)).split('Replay')[1] ?? '';
    const track = (await selectedTrack(page)) ?? '';
    expect(of.startsWith(track.split(', not saved')[0]?.split(', awaiting')[0] ?? '?')).toBe(true);
    await draggedTo(page, present.left + 200);
    await expect.poll(async () => (await lineStands(page)).isPresent).toBe(true);
    // By the button too; and nothing ran for any of it.
    await movedBack(page);
    await control(page, toTheEnd).click();
    await expect.poll(async () => (await lineStands(page)).isPresent).toBe(true);
    expect(await contextsListed(page)).toEqual(listed);
    expect(await paceLine(page)).toContain('Paused');
  });

  it('stops an endless loop while the page stays alive', { timeout }, async () => {
    const page = await shell.looping();
    await runMain(page).click();
    // The page answers while the loop spins, says the program is busy, takes the press on Stop
    // and says the run was stopped.
    expect(await loopStopped(page)).toEqual({ page: 'answering', saidBusy: true, stopped: true });
  });
}
