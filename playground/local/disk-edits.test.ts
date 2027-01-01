/**
 * The page's edits beside the disk's texts (disk-edits.ts), over texts held in a map and a server
 * that writes a disk of its own as `ista dev`'s does: only over the text the page read.
 */

import {
  type Answered,
  type CommandOf,
  listeners,
  type ProjectOnDisk,
} from '@istalang/ista/playground';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DiskEdits, type EditedTexts } from './disk-edits.ts';

const refused = (why: string) => ({ kind: 'refused', why }) as Answered<never>;

/** A digest as good as any: a text's own. */
const diskText = (text: string) => ({ text, digest: `#${text}` });

/** A text as a document holds it: no byte order mark, one end of line. */
const asHeld = (text: string) =>
  (text.startsWith('\uFEFF') ? text.slice(1) : text).replaceAll('\r\n', '\n');

/** A page's texts, held as a document holds them, a disk, and the edits between them. */
function edited(files: Readonly<Record<string, string>>) {
  const page = new Map<string, string>();
  const disk = new Map(Object.entries(files));
  const changed = listeners();
  const texts: EditedTexts = {
    asHeld,
    held: () => Object.fromEntries(page),
    put: (path, text) => {
      page.set(path, asHeld(text));
      changed.tell();
      return asHeld(text);
    },
    drop: (path) => {
      page.delete(path);
      changed.tell();
    },
    onChange: changed.listen,
  };
  const sent: unknown[] = [];
  /** What is typed while a save is on its way, once. */
  let meanwhile: (() => void) | undefined;
  const edits = new DiskEdits(texts, (asked) => {
    sent.push(asked);
    if (asked.kind !== 'save') {
      return Promise.resolve(refused('no such command'));
    }
    const command = asked as CommandOf<'save'>;
    meanwhile?.();
    meanwhile = undefined;
    const there = disk.get(command.file);
    if ((there === undefined ? undefined : diskText(there).digest) !== command.of) {
      return Promise.resolve(refused('changed on the disk'));
    }
    disk.set(command.file, command.text);
    const result = { digest: diskText(command.text).digest };
    return Promise.resolve({ kind: 'done', result } as Answered<never>);
  });
  const listed = (): ProjectOnDisk['files'] =>
    Object.fromEntries([...disk].map(([path, text]) => [path, diskText(text)]));
  edits.read(listed());
  return {
    edits,
    page,
    disk,
    sent,
    type: (path: string, text: string) => texts.put(path, text),
    /** The disk holds `text` at `path`, none for a file gone, and the page reads it. */
    written: (path: string, text: string | undefined) => {
      if (text === undefined) {
        disk.delete(path);
      } else {
        disk.set(path, text);
      }
      edits.read(listed());
    },
    /** The disk is asked for its files now; what the page hears the answer with, whenever. */
    asked: () => {
      const there = listed();
      const heard = edits.listing();
      return () => heard(there);
    },
    whileSaving: (typed: () => void) => {
      meanwhile = typed;
    },
    unsaved: () => [...edits.unsaved.get()],
    answer: (title: string) =>
      edits.asked
        .get()
        ?.actions.find((action) => action.title === title)
        ?.press(),
  };
}

describe('a file edited on the page', () => {
  it('is unsaved while its text is another than the disk’s, and no longer once put back', () => {
    const { page, type, unsaved } = edited({ 'main.ista': 'one', 'prices.ista': 'two' });
    expect(Object.fromEntries(page)).toEqual({ 'main.ista': 'one', 'prices.ista': 'two' });
    expect(unsaved()).toEqual([]);
    type('prices.ista', 'three');
    expect(unsaved()).toEqual(['prices.ista']);
    type('prices.ista', 'two');
    expect(unsaved()).toEqual([]);
  });

  it('is written as it stands, over the text it is an edit of, and saved from then on', async () => {
    const { edits, disk, sent, type, unsaved } = edited({ 'main.ista': 'one' });
    type('main.ista', 'two');
    expect(await edits.save('main.ista')).toBeUndefined();
    expect(sent).toEqual([{ kind: 'save', file: 'main.ista', text: 'two', of: '#one' }]);
    expect(disk.get('main.ista')).toBe('two');
    expect(unsaved()).toEqual([]);
    // Saved again with nothing typed, nothing is asked of the server.
    await edits.save('main.ista');
    expect(sent).toHaveLength(1);
  });

  it('keeps its saved text when the disk, asked before the save, is heard after it', async () => {
    const { edits, page, type, asked, unsaved } = edited({ 'main.ista': 'one', 'b.ista': 'b' });
    type('main.ista', 'two');
    const heard = asked();
    await edits.save('main.ista');
    heard();
    expect(page.get('main.ista')).toBe('two');
    expect(unsaved()).toEqual([]);
    expect(edits.asked.get()).toBeUndefined();
  });

  it('is saved once typed into the text kept over the disk’s, read as a document reads it', () => {
    const { type, written, answer, unsaved } = edited({ 'main.ista': 'one' });
    type('main.ista', 'mine');
    written('main.ista', '\uFEFFa\r\nb');
    answer('Keep mine');
    expect(unsaved()).toEqual(['main.ista']);
    type('main.ista', 'a\nb');
    expect(unsaved()).toEqual([]);
  });

  it('stays unsaved by what was typed while it was written', async () => {
    const { edits, disk, type, unsaved, whileSaving } = edited({ 'main.ista': 'one' });
    type('main.ista', 'two');
    whileSaving(() => type('main.ista', 'three'));
    await edits.save('main.ista');
    expect(disk.get('main.ista')).toBe('two');
    expect(unsaved()).toEqual(['main.ista']);
  });

  it('is not asked about where the disk is read holding the very text being written', async () => {
    const { edits, type, written, unsaved, whileSaving } = edited({ 'main.ista': 'one' });
    type('main.ista', 'two');
    whileSaving(() => {
      type('main.ista', 'three');
      written('main.ista', 'two');
    });
    await edits.save('main.ista');
    expect(edits.asked.get()).toBeUndefined();
    expect(unsaved()).toEqual(['main.ista']);
  });

  it('is saved as it last stood where it is saved again before the first save is answered', async () => {
    // A build holds the server for seconds, so a second press comes before the first's answer.
    const pressedAgain = edited({ 'main.ista': 'one' });
    pressedAgain.type('main.ista', 'two');
    const twice = [pressedAgain.edits.save('main.ista'), pressedAgain.edits.save('main.ista')];
    expect(await Promise.all(twice)).toEqual([undefined, undefined]);
    expect(pressedAgain.disk.get('main.ista')).toBe('two');
    expect(pressedAgain.unsaved()).toEqual([]);

    const typedOn = edited({ 'main.ista': 'one' });
    typedOn.type('main.ista', 'two');
    const first = typedOn.edits.save('main.ista');
    typedOn.type('main.ista', 'three');
    expect(await Promise.all([first, typedOn.edits.save('main.ista')])).toEqual([
      undefined,
      undefined,
    ]);
    expect(typedOn.disk.get('main.ista')).toBe('three');
    expect(typedOn.unsaved()).toEqual([]);
  });

  it('stays unsaved where the server refuses the write, which says why', async () => {
    const { edits, disk, type, unsaved } = edited({ 'main.ista': 'one' });
    type('main.ista', 'two');
    disk.set('main.ista', 'theirs');
    expect(await edits.save('main.ista')).toBe('changed on the disk');
    expect(disk.get('main.ista')).toBe('theirs');
    expect(unsaved()).toEqual(['main.ista']);
  });
});

describe('a file the disk changes', () => {
  it('is taken as the disk has it where the page did not edit it, and goes where the disk lost it', () => {
    const { edits, page, written, unsaved } = edited({ 'main.ista': 'one', 'prices.ista': 'two' });
    written('main.ista', 'theirs');
    written('prices.ista', undefined);
    written('more.ista', 'new');
    expect(Object.fromEntries(page)).toEqual({ 'main.ista': 'theirs', 'more.ista': 'new' });
    expect(unsaved()).toEqual([]);
    expect(edits.asked.get()).toBeUndefined();
  });

  it('keeps the page’s text where it was edited, and asks which stands', () => {
    const { edits, page, type, written, unsaved, answer } = edited({ 'main.ista': 'one' });
    type('main.ista', 'mine');
    written('main.ista', 'theirs');
    expect(page.get('main.ista')).toBe('mine');
    expect(edits.asked.get()?.words).toBe(
      'main.ista changed on the disk while you edited it here.',
    );
    answer('Load the disk’s');
    expect(page.get('main.ista')).toBe('theirs');
    expect(unsaved()).toEqual([]);
    expect(edits.asked.get()).toBeUndefined();
  });

  it('is written over, once kept, as an edit of what the disk holds now', async () => {
    const { edits, disk, sent, type, written, unsaved, answer } = edited({ 'main.ista': 'one' });
    type('main.ista', 'mine');
    written('main.ista', 'theirs');
    answer('Keep mine');
    expect(edits.asked.get()).toBeUndefined();
    expect(unsaved()).toEqual(['main.ista']);
    expect(await edits.save('main.ista')).toBeUndefined();
    expect(sent.at(-1)).toMatchObject({ of: '#theirs' });
    expect(disk.get('main.ista')).toBe('mine');
  });

  it('asks nothing where the disk came to hold the page’s own text', () => {
    const { edits, type, written, unsaved } = edited({ 'main.ista': 'one' });
    type('main.ista', 'same');
    written('main.ista', 'same');
    expect(edits.asked.get()).toBeUndefined();
    expect(unsaved()).toEqual([]);
  });

  it('is not unsaved for what a document reads its own way: a byte order mark, a line’s end', async () => {
    const marked = '\uFEFFone\r\ntwo\n';
    const { edits, page, disk, sent, written, unsaved } = edited({ 'main.ista': marked });
    expect(page.get('main.ista')).toBe('one\ntwo\n');
    expect(unsaved()).toEqual([]);
    // Nothing to write, so the disk keeps its own form.
    await edits.save('main.ista');
    expect(sent).toEqual([]);
    expect(disk.get('main.ista')).toBe(marked);
    // Read again as it is, and changed there: taken in, nothing asked.
    written('main.ista', marked);
    written('main.ista', '\uFEFFthree\r\n');
    expect(page.get('main.ista')).toBe('three\n');
    expect(edits.asked.get()).toBeUndefined();
    expect(unsaved()).toEqual([]);
  });

  it('answers a question by the disk as it stands when answered, changed again meanwhile', async () => {
    const loaded = edited({ 'main.ista': 'one' });
    loaded.type('main.ista', 'mine');
    loaded.written('main.ista', 'two');
    loaded.written('main.ista', 'three');
    loaded.answer('Load the disk’s');
    expect(loaded.page.get('main.ista')).toBe('three');
    expect(loaded.unsaved()).toEqual([]);

    const kept = edited({ 'main.ista': 'one' });
    kept.type('main.ista', 'mine');
    kept.written('main.ista', 'two');
    kept.written('main.ista', 'three');
    kept.answer('Keep mine');
    expect(await kept.edits.save('main.ista')).toBeUndefined();
    expect(kept.disk.get('main.ista')).toBe('mine');
  });

  it('keeps a byte order mark the disk’s text began with, at every save', async () => {
    const { edits, disk, type, written, unsaved } = edited({ 'main.ista': '\uFEFFone\n' });
    type('main.ista', 'two\n');
    expect(await edits.save('main.ista')).toBeUndefined();
    expect(disk.get('main.ista')).toBe('\uFEFFtwo\n');
    written('main.ista', '\uFEFFtwo\n');
    expect(unsaved()).toEqual([]);
    type('main.ista', 'three\n');
    expect(await edits.save('main.ista')).toBeUndefined();
    expect(disk.get('main.ista')).toBe('\uFEFFthree\n');
    // Taken away on the disk, it is not put back.
    written('main.ista', 'four\n');
    type('main.ista', 'five\n');
    await edits.save('main.ista');
    expect(disk.get('main.ista')).toBe('five\n');
  });

  it('asks of an edited file it deleted, which kept is made again by a save', async () => {
    const { edits, page, disk, type, written, answer } = edited({ 'main.ista': 'one' });
    type('main.ista', 'mine');
    written('main.ista', undefined);
    expect(edits.asked.get()?.words).toBe(
      'main.ista is no longer a file of the project on the disk, and you edited it here.',
    );
    answer('Keep mine');
    expect(page.get('main.ista')).toBe('mine');
    expect(await edits.save('main.ista')).toBeUndefined();
    expect(disk.get('main.ista')).toBe('mine');
  });
});

const someFile = fc.constantFrom('a.ista', 'b.ista');
const someText = fc.constantFrom('one', 'two', 'three');
const step = fc.oneof(
  fc.record({ does: fc.constant('type' as const), file: someFile, text: someText }),
  fc.record({ does: fc.constant('write' as const), file: someFile, text: fc.option(someText) }),
  fc.record({ does: fc.constant('save' as const), file: someFile }),
  fc.record({ does: fc.constant('answer' as const), keep: fc.boolean() }),
);
type Step = typeof step extends fc.Arbitrary<infer Drawn> ? Drawn : never;

/** A page and a disk a person works on, with what they typed and are owed. */
function worked() {
  const { edits, page, disk, type, written, answer } = edited({ 'a.ista': 'one' });
  /** What was typed in each file and neither held by the disk since nor given up. */
  const owed = new Map<string, string>();
  const does = {
    // Typed in a file the page shows: one it has none of has no editor to type in.
    type: ({ file, text }: Extract<Step, { does: 'type' }>) => {
      if (page.has(file)) {
        type(file, text);
        owed.set(file, text);
      }
    },
    write: ({ file, text }: Extract<Step, { does: 'write' }>) => written(file, text ?? undefined),
    save: ({ file }: Extract<Step, { does: 'save' }>) => edits.save(file),
    answer: ({ keep }: Extract<Step, { does: 'answer' }>) => {
      const question = edits.asked.get();
      const [about] = question?.words.split(' ') ?? [];
      if (!keep && about !== undefined) {
        owed.delete(about);
      }
      answer(keep ? 'Keep mine' : (question?.actions[0]?.title ?? ''));
    },
  } satisfies { readonly [Does in Step['does']]: (step: Extract<Step, { does: Does }>) => unknown };
  return {
    done: async (each: Step) => {
      await (does[each.does] as (step: Step) => unknown)(each);
      for (const [path, typed] of [...owed]) {
        if (disk.get(path) === typed) {
          owed.delete(path);
        }
      }
    },
    /** What the page holds of each file a person is owed their text of, beside that text. */
    kept: () => [...owed].map(([path, typed]) => ({ path, typed, held: page.get(path) })),
  };
}

describe('whatever is typed, written and answered', () => {
  it('leaves what a person typed on the page until the disk held it or they gave it up', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 30 }), async (steps) => {
        const { done, kept } = worked();
        for (const each of steps) {
          // biome-ignore lint/performance/noAwaitInLoops: each step follows the one before it.
          await done(each);
          expect(kept().filter(({ typed, held }) => held !== typed)).toEqual([]);
        }
      }),
    );
  });
});
