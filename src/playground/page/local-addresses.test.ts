/** `ista dev`'s addresses and its stream of events (local-addresses.ts), as server and page share them. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { SessionEvent } from '../protocol/page-events.ts';
import { eventLine, eventsRead, localAddresses, panelKey, panelOfPath } from './local-addresses.ts';

const logged = (text: string, id: string): SessionEvent =>
  ({ kind: 'clock', now: text.length, started: 0, id }) as SessionEvent;

describe("a panel's address", () => {
  it('gives back the key it was written from, whatever its stand-in and panel are named', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.nat(), (standIn, panel, attempt) => {
        const key = panelKey(standIn, panel);
        const [path = '', query] = localAddresses.panel(key, attempt).split('?');
        expect(panelOfPath(path)).toBe(key);
        expect(query).toBe(`attempt=${attempt}`);
        expect(key.split('/').map(decodeURIComponent)).toEqual([standIn, panel]);
      }),
    );
  });

  it('is no other address of the server', () => {
    for (const path of [
      '',
      'events',
      'commands',
      'page.css',
      'page.js',
      'panels/mail/outbox.css',
    ]) {
      expect(panelOfPath(path)).toBeUndefined();
    }
  });
});

describe('the stream of events', () => {
  it('reads the same events however its text is cut into chunks', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { maxLength: 6 }),
        fc.array(fc.nat(40), { maxLength: 8 }),
        (texts, cuts) => {
          const events = texts.map((text, index) => logged(text, `s:${index}`));
          const stream = events.map(eventLine).join('');
          const read: unknown[] = [];
          let unread = '';
          let from = 0;
          for (const cut of [...cuts, stream.length]) {
            const chunk = stream.slice(from, from + cut);
            from += chunk.length;
            const { events: whole, rest } = eventsRead(unread + chunk);
            read.push(...whole);
            unread = rest;
          }
          expect(read).toEqual(events);
          expect(unread).toBe('');
        },
      ),
    );
  });
});
