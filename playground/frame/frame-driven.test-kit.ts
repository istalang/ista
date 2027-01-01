/**
 * The frame in a real browser, driven and read as a person does it: by what its parts are called
 * on the page, never by a class or an id. One kit for both shells' end-to-end tests
 * (web/end-to-end.nightly.test.ts, local/dev-page.slow.nightly.test.ts), since the frame is one:
 * what differs between them is who serves the page and where its code is.
 *
 * - **A reading waits for what it reads:** the debugger asks the session for a step's stack, so
 *   its sections say nothing is recorded until the answer is in (`movedFrom`). A place is read
 *   off the timeline's line, the one thing here read by an attribute: the line says nothing.
 * - **The timeline is the bottom tab shown** to every reading and control here. A test that shows
 *   another (Logs) shows the timeline again before it drives or reads the run (`timelineShown`):
 *   the bottom panel has one bar, the open tab's.
 * - **It drives and reads, and asserts nothing:** what must hold is said by the tests
 *   (both-shells.test-kit.ts, and each shell's own).
 * - Both shells run the playground's fixture program (src/playground/testing/fixture/), whose
 *   mail stand-in leaves a call for the person once its panel is told to (`mailLeftToPerson`).
 */

import type { Locator, Page } from 'playwright';

/** How long a reading waits for what it expects before it fails, in milliseconds. */
const patience = 15_000;

/** What `read` gives once it gives something; fails saying `what` it waited for, and what stood. */
export async function until<Read>(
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

export const timeline = (page: Page): Locator => page.getByRole('region', { name: 'Timeline' });

/** Ticks the item `path` of what the timeline shows (its filter), and shuts the card. */
export async function showPath(page: Page, path: string): Promise<void> {
  const shown = 'Show on the timeline';
  await timeline(page)
    .getByRole('button', { name: new RegExp(`^${shown}`, 'u') })
    .click();
  await page.getByRole('dialog', { name: shown }).getByText(path, { exact: true }).click();
  await page.keyboard.press('Escape');
}

/** One of the timeline's controls, by what it says it does: `Step over: …`. */
export const control = (page: Page, says: string | RegExp): Locator =>
  timeline(page).getByRole('group', { name: 'Run control' }).getByRole('button', { name: says });

/** The timeline's words of how the run is paced: its pill and its line. */
export const paceLine = async (page: Page): Promise<string> =>
  (await timeline(page).textContent()) ?? '';

/** What the timeline says of a run that ran to its end, and of one that was stopped. */
export const OVER = 'The program is over';
export const STOPPED = 'The program was stopped';

/** The timeline once it says `words`. */
export const paceSays = (page: Page, words: string): Promise<void> =>
  timeline(page).getByText(words).first().waitFor();

/**
 * The page once build `number` is the one in use, of the code as it is. What follows a change of
 * the code (an example picked, a file edited and built): `ready` alone stands on the build before
 * it too, while the page has not heard of the change.
 */
export const buildStands = (page: Page, number: number): Promise<void> =>
  page.locator('header').getByText(`Build ${number}, up to date`).waitFor();

/** The page once its build is taken and `main` may be run. */
export async function ready(page: Page): Promise<void> {
  await runMain(page).and(page.locator(':enabled')).waitFor();
}

const sideIcons = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Side panels' }).getByRole('button');

/** The titles of the side panels the page lists, in the order of their icons. */
export const sideTitles = (page: Page): Promise<readonly string[]> =>
  sideIcons(page).evaluateAll((icons) =>
    icons.map((icon) => icon.getAttribute('aria-label') ?? ''),
  );

const isOn = async (pressed: Locator, attribute: string): Promise<boolean> =>
  (await pressed.getAttribute(attribute)) === 'true';

/**
 * What the panel titled `title` is opened by, with its count on it: its icon, its tab of the
 * bottom panel, or the head of its section, found by opening each side panel in turn, since a
 * section is drawn only under the side panel it stands in. Fails for a panel of the main area,
 * which is listed nowhere: something on the page opens it.
 */
export function stand(page: Page, title: string): Promise<Locator> {
  // A count follows the title with no space where it is drawn beside it.
  const named = new RegExp(`^${title}(\\s|\\d|$)`, 'u');
  const icon = sideIcons(page).and(page.getByLabel(title, { exact: true }));
  const bottom = page
    .getByRole('navigation', { name: 'Bottom panels' })
    .getByRole('button', { name: named });
  const head = page.getByRole('button', { name: named }).and(page.locator('[aria-expanded]'));
  return until(`the panel ${title} to be listed`, async () => {
    for (const found of [icon, bottom, head]) {
      // biome-ignore lint/performance/noAwaitInLoops: the first that is there is the one.
      if ((await found.count()) > 0) {
        return { stands: found.first() };
      }
    }
    for (const each of await sideIcons(page).all()) {
      // biome-ignore lint/performance/noAwaitInLoops: one side panel is open at a time.
      if (!(await isOn(each, 'aria-pressed'))) {
        await each.click();
      }
      if ((await head.count()) > 0) {
        return { stands: head.first() };
      }
    }
    return { stood: `side panels ${(await sideTitles(page)).join(', ')}` };
  });
}

/** The panel `title` once it counts `count` items where it stands, drawn or not. */
export const standCounts = async (page: Page, title: string, count: number): Promise<void> =>
  (await stand(page, title)).getByText(String(count), { exact: true }).waitFor();

/**
 * The panel titled `title`, shown where it stands unless it is. Read again until it is drawn: a
 * side panel's icon shuts the one open, so a press decided as the page's width changed is undone
 * by the next.
 */
export async function panel(page: Page, title: string): Promise<Locator> {
  const its = await stand(page, title);
  const isHead = (await its.getAttribute('aria-expanded')) !== null;
  const shown = page.getByRole('article', { name: title, exact: true });
  return until(`the panel ${title} to be drawn`, async () => {
    if (await shown.isVisible()) {
      return { stands: shown };
    }
    if (!(await isOn(its, isHead ? 'aria-expanded' : 'aria-pressed'))) {
      await its.click();
    }
    return { stood: 'not drawn' };
  });
}

/** The timeline shown again in the bottom panel, after another of its tabs was. */
export const timelineShown = (page: Page): Promise<Locator> => panel(page, 'Timeline');

/** Tells the fixture's mail, in its panel, to leave the next mail for the person. */
export async function mailLeftToPerson(page: Page): Promise<void> {
  const outbox = await panel(page, 'Outbox');
  await outbox.getByRole('button', { name: 'Leave the next to me' }).click();
  await outbox.getByRole('button', { name: 'Send by itself' }).waitFor();
}

/** Answers the one call Calls holds to answer with a receipt of `id`, in the form it has at once. */
export async function answeredWithReceipt(page: Page, id: string): Promise<void> {
  const calls = await panel(page, 'Calls');
  await calls.getByRole('textbox').fill(id);
  await calls.getByRole('button', { name: 'Send answer' }).click();
  await calls.getByText('Nothing to answer').waitFor();
}

/** The timeline's tracks: each a button named by what ran and how it stands, `main, not saved, returned`. */
const tracks = (page: Page): Locator => {
  const ran = timeline(page).getByRole('group', { name: 'What ran' });
  return ran.getByRole('button', { pressed: true }).or(ran.getByRole('button', { pressed: false }));
};

/** What the timeline lists as having run, each as its track says it: `main, not saved, returned`. */
export function contextsListed(page: Page): Promise<readonly string[]> {
  return tracks(page).evaluateAll((all) => all.map((track) => track.ariaLabel ?? ''));
}

/** The page once its timeline lists `words` among what ran: `main, not saved, returned`. */
export const contextStands = (page: Page, words: string): Promise<void> =>
  until(`'${words}' among what ran`, async () => {
    const listed = await contextsListed(page);
    return listed.includes(words) ? { stands: undefined } : { stood: listed.join('; ') };
  });

/** Selects, on its track, the start or context whose words begin with `words`, unless it is selected. */
export async function selected(page: Page, words: string): Promise<void> {
  const listed = await contextsListed(page);
  const at = listed.findIndex((each) => each.startsWith(words));
  if (at < 0) {
    throw new Error(`No context begins with '${words}': ${listed.join('; ')}.`);
  }
  const track = tracks(page).nth(at);
  if ((await track.getAttribute('aria-pressed')) !== 'true') {
    await track.click();
  }
}

/** The track drawn as selected, as it says itself; undefined where none is. */
export async function selectedTrack(page: Page): Promise<string | undefined> {
  const lit = timeline(page).getByRole('group', { name: 'What ran' });
  const [track] = await lit.getByRole('button', { pressed: true }).all();
  return (await track?.getAttribute('aria-label')) ?? undefined;
}

/** What the debugger shows of what is selected, as it stands or as it stood at the position. */
export interface DebuggerShown {
  /**
   * How things stand where it reads, which the timeline says: its word of a place looked at
   * (`Replay`, `At a breakpoint`), else how what is selected stands (`Returned`, `Awaiting`).
   */
  readonly standing: string;
  /** The function whose variables are shown. */
  readonly variablesOf: string | undefined;
  /** Each variable's value as the page writes it, by its name. */
  readonly variables: Readonly<Record<string, string>>;
  /** The call stack, innermost first: each frame's function, and its line or `library`. */
  readonly stack: readonly (readonly [name: string, at: string])[];
}

const notReplay = /^(?!Replay)/u;
/** The timeline's words of a place looked at, which stand before how what is selected does. */
const LOOKED: readonly string[] = ['Replay', 'At a breakpoint'];
const variablesTitle = /^Variables of (?<function>.+)$/u;

/** What stands in the place of a stack until it is read. */
const NOT_READ: readonly (string | undefined)[] = [
  'Nothing is recorded of it yet',
  'Reading the record',
];

/** The handle the timeline's line is moved by: its slider by name, the scale being another. */
export const lineHandle = (page: Page): Locator =>
  timeline(page).getByRole('slider', { name: 'Where you look in the run' });

/** Whose place the line stands at and its line, as the line says itself: `main, line 7`. */
export const stoodSaid = async (page: Page): Promise<string> =>
  (await lineHandle(page).getAttribute('aria-valuetext')) ?? '';

/** The place the timeline's line stands at, as the page names it; undefined at the present. */
export const placeLooked = (page: Page): Promise<string | undefined> =>
  timeline(page).evaluate(
    (region) => region.querySelector('[data-line]')?.getAttribute('data-place') ?? undefined,
  );

/** How things stand, as the timeline says it: of the place looked at, else of what is selected. */
async function standingRead(page: Page): Promise<string> {
  const mode = await timeline(page).evaluate(
    (region) => region.querySelector('[role=status]')?.textContent ?? '',
  );
  if (LOOKED.includes(mode)) {
    return mode;
  }
  // A track says itself as `main, not saved, returned`: how it stands is its last word.
  const word = (await selectedTrack(page))?.split(', ').at(-1) ?? '';
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

async function debuggerRead(
  page: Page,
): Promise<DebuggerShown & { readonly isRead: boolean; readonly place: string | undefined }> {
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
    return { sections };
  });
  const variables = read.sections.find(({ title }) => title.startsWith('Variables'));
  const stack = read.sections.find(({ title }) => title === 'Call stack');
  const rows = [...(variables?.rows ?? []), ...(stack?.rows ?? [])];
  return {
    standing: await standingRead(page),
    variablesOf: variablesTitle.exec(variables?.title ?? '')?.groups?.function,
    variables: Object.fromEntries(
      (variables?.rows ?? [])
        .filter(([name = '']) => name.endsWith(':'))
        .map(([name = '', value = '']) => [name.slice(0, -1), value]),
    ),
    stack: (stack?.rows ?? []).map((row) => [row[0] ?? '', row.at(-1) ?? ''] as const),
    isRead: stack !== undefined && rows.every(([title]) => !NOT_READ.includes(title)),
    place: await placeLooked(page),
  };
}

/** What the debugger shows once things stand as `standing` and the stack it asked for is in. */
export async function debuggerShows(page: Page, standing: string | RegExp): Promise<DebuggerShown> {
  await panel(page, 'Debugger');
  const stands = (said: string) =>
    typeof standing === 'string' ? said === standing : standing.test(said);
  return until(`the debugger to show its stack with things standing '${standing}'`, async () => {
    const { isRead, ...shown } = await debuggerRead(page);
    return stands(shown.standing) && isRead
      ? { stands: shown }
      : { stood: `'${shown.standing}', its stack ${isRead ? 'read' : 'not read yet'}` };
  });
}

/** The debugger once the page looks at the present again. */
export const replayLeft = (page: Page): Promise<DebuggerShown> => debuggerShows(page, notReplay);

/** The debugger once the page looks at another place than `before`, the stack there read. */
async function movedFrom(page: Page, before: string | undefined): Promise<DebuggerShown> {
  await panel(page, 'Debugger');
  // The line moves before the panel is drawn again: a reading stands once it is read twice alike.
  let last = '';
  return until('the page to look at another place', async () => {
    const { isRead, place, ...shown } = await debuggerRead(page);
    const read = JSON.stringify({ place, shown });
    const isSettled = read === last;
    last = read;
    return place !== before && isRead && isSettled
      ? { stands: shown }
      : { stood: `'${shown.standing}' at ${place ?? 'the present'}` };
  });
}

/** What the debugger shows once the timeline's line moved by `key`, a place of whatever ran. */
async function movedBy(page: Page, key: string): Promise<DebuggerShown> {
  const before = await placeLooked(page);
  await lineHandle(page).press(key);
  return movedFrom(page, before);
}

/** The line moved one place back, whatever ran it: what the debugger shows there. */
export const movedBack = (page: Page): Promise<DebuggerShown> => movedBy(page, 'ArrowLeft');

/** The line moved one place on, whatever ran it: what the debugger shows there. */
export const movedOn = (page: Page): Promise<DebuggerShown> => movedBy(page, 'ArrowRight');

/** What the debugger shows once the control `title` was pressed and the page stands elsewhere. */
export async function stepped(page: Page, title: string): Promise<DebuggerShown> {
  const before = await placeLooked(page);
  await control(page, new RegExp(`^${title}: `, 'u')).click();
  return movedFrom(page, before);
}

/** What the debugger shows once `key` was pressed, wherever the keyboard is, and the page stands elsewhere. */
export async function steppedByKey(page: Page, key: string): Promise<DebuggerShown> {
  const before = await placeLooked(page);
  await page.keyboard.press(key);
  return movedFrom(page, before);
}

/** The first place of what ran, the line taken there by the key of a slider, and back to the present. */
export async function firstPlace(page: Page): Promise<string | undefined> {
  await lineHandle(page).press('Home');
  const first = await until('the first place', async () => {
    const place = await placeLooked(page);
    return place === undefined ? { stood: 'the present' } : { stands: place };
  });
  await lineHandle(page).press('End');
  await until('the present', async () => {
    const place = await placeLooked(page);
    return place === undefined ? { stands: true } : { stood: place };
  });
  return first;
}

/**
 * Walks from the present back to the first line anybody ran, a place at a time, across whatever
 * ran: what the debugger showed at each, the latest first.
 */
export async function walkedBack(page: Page): Promise<readonly DebuggerShown[]> {
  const first = await firstPlace(page);
  const shown: DebuggerShown[] = [];
  do {
    // biome-ignore lint/performance/noAwaitInLoops: a person moves one at a time.
    shown.push(await movedBack(page));
  } while ((await placeLooked(page)) !== first);
  return shown;
}

/** Walks `places` places on: what the debugger showed at each, in order. */
export async function walkedOn(page: Page, places: number): Promise<readonly DebuggerShown[]> {
  const shown: DebuggerShown[] = [];
  for (let walked = 0; walked < places; walked += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: a person moves one at a time.
    shown.push(await movedOn(page));
  }
  return shown;
}

/** The place the timeline's line stands at: its offset in the tracks, and whether it is the present. */
export async function lineStands(
  page: Page,
): Promise<{ readonly left: number; readonly isPresent: boolean }> {
  const line = timeline(page).locator('[data-line]');
  return {
    left: await line.evaluate((its) => Number.parseFloat((its as HTMLElement).style.left)),
    isPresent: (await line.getAttribute('data-line')) === 'present',
  };
}

/** The marks the timeline draws, each by its name: `main: Awaiting call send, …`. */
export function marksDrawn(page: Page): Promise<readonly string[]> {
  const marks = timeline(page).getByRole('group', { name: 'What ran' }).getByRole('button');
  return marks.evaluateAll((all) =>
    all.flatMap((mark) => (mark.hasAttribute('aria-pressed') ? [] : [mark.ariaLabel ?? ''])),
  );
}

const PAUSED = 'Nothing passes until you step or play.';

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
