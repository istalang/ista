/** The folder `ista dev` gives its stand-ins (scratch.ts): there while it runs, gone when it ends. */

import { EventEmitter } from 'node:events';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scratchFolder } from './scratch.ts';

/** A process as the folder's life hangs on one: what it was told, and the codes it ended with. */
function lifetime() {
  const events = new EventEmitter();
  const ended: number[] = [];
  return {
    events,
    ended,
    life: {
      once: (event: string, listener: () => void) => events.once(event, listener),
      // A process that exits tells `exit`, as Node's does.
      exit: (code: number) => {
        ended.push(code);
        events.emit('exit');
      },
    },
  };
}

describe("ista dev's scratch folder", () => {
  it('is removed with what it holds when the process exits', () => {
    const { events, life } = lifetime();
    const folder = scratchFolder(life);
    writeFileSync(join(folder, 'main.db'), 'rows');
    expect(existsSync(folder)).toBe(true);
    events.emit('exit');
    expect(existsSync(folder)).toBe(false);
  });

  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ] as const)(
    'is removed when %s ends the process, which exits as Node ends it',
    (signal, code) => {
      const { events, ended, life } = lifetime();
      const folder = scratchFolder(life);
      events.emit(signal);
      expect(ended).toEqual([code]);
      expect(existsSync(folder)).toBe(false);
    },
  );
});
