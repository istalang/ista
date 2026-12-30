/**
 * The frame in a real browser, driven and read as a person does it: by what its parts are called
 * on the page, never by a class or an id. One kit for both shells' end-to-end tests
 * (web/end-to-end.nightly.test.ts, local/dev-page.slow.nightly.test.ts), since the frame is one:
 * what differs between them is who serves the page and where its code is.
 *
 * - **A reading waits for what it reads:** the debugger asks the session for a step's stack, so
 *   its sections say nothing is recorded until the answer is in (`replayed`).
 * - **It drives and reads, and asserts nothing:** what must hold is said by the tests
 *   (both-shells.test-kit.ts, and each shell's own).
 * - Both shells run the playground's fixture program (src/playground/testing/fixture/), whose
 *   mail stand-in leaves a call for the person once its panel is told to (`mailLeftToPerson`).
 */

import type { Locator, Page } from 'playwright';

/** How long a reading waits for what it expects before it fails, in milliseconds. */
const patience = 15_000;

/** What `read` gives once it gives something; fails saying `what` it waited for, and what stood. */
async function until<Read>(
  what: string,
  read: () => Promise<{ readonly stands: Read } | { readonly stood: string }>,
  within = patience,
): Promise<Read> {
  const deadline = Date.now() + within;
  for (;;) {
    // biome-ignore lint/performance/noAwaitInLoops: each reading follows the one before.
    const last = await read();
    if ('stands' in last) {
      return last.stands;
    }
    if (Date.now() > deadline) {
      throw new Error(`Waited for ${what}, which never stood: ${last.stood}.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** The header's button running the program's `main`. */
export const runMain = (page: Page): Locator => page.getByRole('button', { name: 'Run main' });

/** The page's one message, under its header. */
export const strip = (page: Page): Locator => page.locator('[data-ista-frame] [role=status]');

const timeline = (page: Page): Locator => page.getByRole('region', { name: 'Timeline' });

/** One of the timeline's four controls, by what it says it does. */
export const control = (page: Page, says: string | RegExp): Locator =>
  timeline(page).getByRole('group', { name: 'Run control' }).getByRole('button', { name: says });

/** The timeline's words of how the run is paced: its pill and its line. */
export const paceLine = async (page: Page): Promise<string> =>
  (await timeline(page).textContent()) ?? '';

/** The timeline once it says `words`. */
export const paceSays = (page: Page, words: string): Promise<void> =>
  timeline(page).getByText(words).first().waitFor();

/** The page once its build is taken and `main` may be run. */
export async function ready(page: Page): Promise<void> {
  await runMain(page).and(page.locator(':enabled')).waitFor();
}

/** The tab of the panel titled `title`, with its count. */
export const tab = (page: Page, title: string): Locator =>
  page
    .getByRole('navigation', { name: 'Panels' })
    .getByRole('button', { name: new RegExp(`^${title}( |$)`, 'u') });

/** The tab of `title` once it counts `count` items, its panel open or not. */
export const tabCounts = (page: Page, title: string, count: number): Promise<void> =>
  tab(page, title).getByText(String(count), { exact: true }).waitFor();

/** The titles of the tabs the page lists, in their order, each without its count. */
export function tabTitles(page: Page): Promise<readonly string[]> {
  const tabs = page.getByRole('navigation', { name: 'Panels' }).getByRole('button');
  return tabs.evaluateAll((buttons) =>
    buttons.map((button) => button.firstChild?.textContent ?? ''),
  );
}

/** The panel titled `title`, opened by its tab unless it is open. */
export async function panel(page: Page, title: string): Promise<Locator> {
  const its = tab(page, title);
  if ((await its.getAttribute('aria-pressed')) !== 'true') {
    await its.click();
  }
  const shown = page.getByRole('article', { name: title, exact: true });
  await shown.waitFor();
  return shown;
}

/** Tells the fixture's mail, in its panel, to leave the next mail for the person. */
export async function mailLeftToPerson(page: Page): Promise<void> {
  const outbox = await panel(page, 'Outbox');
  await outbox.getByRole('button', { name: 'Leave the next to me' }).click();
  await outbox.getByRole('button', { name: 'Send by itself' }).waitFor();
}

/** Answers the one call "To answer" holds with a receipt of `id`, in its form. */
export async function answeredWithReceipt(page: Page, id: string): Promise<void> {
  const toAnswer = await panel(page, 'To answer');
  await toAnswer.getByRole('button', { name: 'Answer', exact: true }).click();
  await toAnswer.getByRole('textbox').fill(id);
  await toAnswer.getByRole('button', { name: 'Send answer' }).click();
  await toAnswer.getByText('Nothing to answer').waitFor();
}

const contextChoice = (page: Page): Locator => page.getByRole('combobox', { name: 'Context' });

/** What the header's choice of a context lists, each as it says it: `main (returned)`. */
export function contextsListed(page: Page): Promise<readonly string[]> {
  const options = contextChoice(page).getByRole('option');
  return options.evaluateAll((all) => all.map((option) => (option.textContent ?? '').trim()));
}

/** The page once its header lists `words` among what ran: `main (returned)`. */
export const contextStands = (page: Page, words: string): Promise<void> =>
  until(`'${words}' among what ran`, async () => {
    const listed = await contextsListed(page);
    return listed.includes(words) ? { stands: undefined } : { stood: listed.join(', ') };
  });

/** Selects, in the header, the start or context whose words begin with `words`. */
export async function selected(page: Page, words: string): Promise<void> {
  const listed = await contextsListed(page);
  const at = listed.findIndex((each) => each.startsWith(words));
  if (at < 0) {
    throw new Error(`No context begins with '${words}': ${listed.join(', ')}.`);
  }
  await contextChoice(page).selectOption({ index: at });
}

/** What the debugger shows of what is selected or replayed. */
interface DebuggerShown {
  /** Its one line of where things stand: `Replay, step 3 of 26`, `Returned`. */
  readonly pill: string;
  /** The step replayed and how many the record holds; undefined outside a replay. */
  readonly step: number | undefined;
  readonly steps: number | undefined;
  /** The function whose variables are shown. */
  readonly variablesOf: string | undefined;
  /** Each variable's value as the page writes it, by its name. */
  readonly variables: Readonly<Record<string, string>>;
  /** The call stack, innermost first: each frame's function, and its line or `library`. */
  readonly stack: readonly (readonly [name: string, at: string])[];
}

const replayPill = /^Replay, step (?<step>\d+) of (?<steps>\d+)$/u;
const notReplay = /^(?!Replay, )/u;
const variablesTitle = /^Variables of (?<function>.+)$/u;
const stepBack = /^Step back through /u;
const NOT_READ = 'Nothing is recorded of it yet';

async function debuggerRead(page: Page): Promise<DebuggerShown & { readonly isRead: boolean }> {
  const shown = page.getByRole('article', { name: 'Debugger', exact: true });
  const read = await shown.evaluate((article) => {
    const sections = [...article.querySelectorAll('section')].map((section) => {
      const [head, ...rows] = [...section.children];
      const texts = (row: Element) => {
        const [, middle, end] = [...row.children];
        const parts = [...(middle?.children ?? [])].map((part) => part.textContent ?? '');
        return [...parts, end?.textContent ?? ''];
      };
      // A section's head: the mark of whether it is folded, then its title.
      return { title: head?.children[1]?.textContent ?? '', rows: rows.map(texts) };
    });
    return { pill: article.querySelector('[role=status]')?.textContent ?? '', sections };
  });
  const variables = read.sections.find(({ title }) => title.startsWith('Variables'));
  const stack = read.sections.find(({ title }) => title === 'Call stack');
  const rows = [...(variables?.rows ?? []), ...(stack?.rows ?? [])];
  const replay = replayPill.exec(read.pill)?.groups;
  return {
    pill: read.pill,
    step: replay && Number(replay.step),
    steps: replay && Number(replay.steps),
    variablesOf: variablesTitle.exec(variables?.title ?? '')?.groups?.function,
    variables: Object.fromEntries(
      (variables?.rows ?? [])
        .filter(([name = '']) => name.endsWith(':'))
        .map(([name = '', value = '']) => [name.slice(0, -1), value]),
    ),
    stack: (stack?.rows ?? []).map(([name = '', at = '']) => [name, at] as const),
    isRead: stack !== undefined && rows.every(([title]) => title !== NOT_READ),
  };
}

/** The debugger's one line of where things stand, the panel opened. */
async function debuggerPill(page: Page): Promise<Locator> {
  return (await panel(page, 'Debugger')).getByRole('status');
}

/** What the debugger shows once its pill is `pill` and the stack it asked for is in. */
export async function debuggerShows(page: Page, pill: string | RegExp): Promise<DebuggerShown> {
  await panel(page, 'Debugger');
  const stands = (said: string) => (typeof pill === 'string' ? said === pill : pill.test(said));
  return until(`the debugger to show '${pill}' with its stack`, async () => {
    const { isRead, ...shown } = await debuggerRead(page);
    return stands(shown.pill) && isRead
      ? { stands: shown }
      : { stood: `'${shown.pill}', its stack ${isRead ? 'read' : 'not read yet'}` };
  });
}

/** The debugger once it shows no replay. */
export const replayLeft = (page: Page): Promise<DebuggerShown> => debuggerShows(page, notReplay);

/** The debugger at a replay's step other than `step`, the stack of that step read. */
const replayedPast = (page: Page, step: number | undefined): Promise<DebuggerShown> =>
  debuggerShows(page, new RegExp(`^Replay, step (?!${step} )\\d+ of \\d+$`, 'u'));

/** One line back through what is selected or replayed. */
export const steppedBack = (page: Page): Promise<void> => control(page, stepBack).click();

/** One line forward in a replay. */
export const steppedForward = (page: Page): Promise<void> => control(page, 'Next line').click();

/** Whether Back leads somewhere, once the page knows: it asks the record where, after each step. */
function backLeads(page: Page): Promise<boolean> {
  return until('Back to say whether an earlier line is kept', async () => {
    const back = control(page, stepBack);
    // Asked for: the button says nothing yet. Known: enabled, or disabled for good.
    const [isDisabled, isKnown] = [await back.isDisabled(), await linesKnown(page)];
    return isKnown ? { stands: !isDisabled } : { stood: 'still asking' };
  });
}

/** Whether the page knows the lines around where it stands: Next line is a button once it does. */
const linesKnown = async (page: Page): Promise<boolean> =>
  !(await control(page, 'Next line').isDisabled());

/**
 * Replays what is selected from its last line back to its first, a line at each press: what the
 * debugger showed at each, by its step, latest first. Back takes nothing more at the first.
 */
export async function walkedBack(page: Page): Promise<ReadonlyMap<number, DebuggerShown>> {
  await steppedBack(page);
  let at = await debuggerShows(page, replayPill);
  const shown = new Map<number, DebuggerShown>([[at.step ?? 0, at]]);
  // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
  while (await backLeads(page)) {
    await steppedBack(page);
    at = await replayedPast(page, at.step);
    shown.set(at.step ?? 0, at);
  }
  return shown;
}

/** One line forward at each press from where a replay stands, `lines` times: what each showed. */
export async function walkedForward(
  page: Page,
  lines: number,
): Promise<ReadonlyMap<number, DebuggerShown>> {
  const shown = new Map<number, DebuggerShown>();
  let at = await debuggerShows(page, replayPill);
  for (let line = 0; line < lines; line += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
    await backLeads(page);
    await steppedForward(page);
    at = await replayedPast(page, at.step);
    shown.set(at.step ?? 0, at);
  }
  return shown;
}

const busyPill = /^Running for (?<count>\d+) (?<unit>second|minute)/u;

/** How a page stood through a program that loops without end, from its start to its stop. */
interface LoopStopped {
  /** Whether the page went on answering while the loop spun, or how it did not. */
  readonly page: 'answering' | 'frozen' | 'crashed';
  /** Whether the page said for how long the program had been busy. */
  readonly saidBusy: boolean;
  /** Whether the page said the run was stopped once Stop was pressed. */
  readonly stopped: boolean;
}

/** Whether `page` answers within five seconds. */
const answers = (page: Page): Promise<LoopStopped['page']> =>
  Promise.race([
    page
      .evaluate(() => 1 + 1)
      .then(
        () => 'answering' as const,
        () => 'crashed' as const,
      ),
    new Promise<'frozen'>((resolve) => setTimeout(() => resolve('frozen'), 5000)),
  ]);

/**
 * Lets a program that loops without end, just started, spin until the page has said for
 * `noticed` seconds that it is busy, as long as a person takes to notice, then presses Stop.
 */
export async function loopStopped(page: Page, noticed = 15): Promise<LoopStopped> {
  const pill = await debuggerPill(page);
  /** For how many seconds the page says the program has been busy; 0 while it says none. */
  const busyFor = async () => {
    const said = busyPill.exec((await pill.allInnerTexts()).join(''))?.groups;
    return Number(said?.count ?? 0) * (said?.unit === 'minute' ? 60 : 1);
  };
  const deadline = Date.now() + 4 * noticed * 1000;
  let saidBusy = false;
  while (!saidBusy && Date.now() < deadline) {
    // biome-ignore lint/performance/noAwaitInLoops: each look follows the one before.
    const stands = await answers(page);
    if (stands !== 'answering') {
      return { page: stands, saidBusy, stopped: false };
    }
    saidBusy = (await busyFor().catch(() => 0)) >= noticed;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const stop = control(page, 'Stop the program');
  const stopped = await stop
    .click({ timeout: 10_000 })
    .then(() => pill.getByText('Stopped', { exact: true }).waitFor({ timeout: 20_000 }))
    .then(
      () => true,
      () => false,
    );
  return { page: await answers(page), saidBusy, stopped };
}

const PAUSED = 'Nothing passes. Forward lets one answer or timer through.';

/** Whether the debugger says the whole program is paused. */
export async function saysPaused(page: Page): Promise<boolean> {
  return (await (await panel(page, 'Debugger')).getByText(PAUSED).count()) > 0;
}

/** Whether the debugger comes to say the whole program is paused, within a few seconds. */
export async function comesToPause(page: Page): Promise<boolean> {
  const paused = (await panel(page, 'Debugger')).getByText(PAUSED);
  return paused.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false,
  );
}
