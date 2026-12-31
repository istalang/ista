/** The one rule of a panel's name (panel-named.ts), for `open` and a place's `under` alike. */

import { describe, expect, it } from 'vitest';
import { panelNamed } from './panel-named.ts';

const standIns = new Map([
  ['mail', { panels: [{ id: 'outbox', title: 'Outbox', place: { at: 'main' }, page: '' }] }],
  ['notes', { panels: [{ id: 'notes', title: 'Notes', place: { at: 'main' }, page: '' }] }],
] as const);

describe("a panel's name", () => {
  it("is the namer's own panel by its bare id", () => {
    expect(panelNamed('outbox', 'mail', standIns)).toBe('mail/outbox');
  });

  it("is one of the page's where the namer has none by that id", () => {
    expect(panelNamed('calls', 'mail', standIns)).toBe('calls');
    expect(panelNamed('calls', undefined, standIns)).toBe('calls');
  });

  it("is another plug-in's by its whole key alone", () => {
    expect(panelNamed('notes/notes', 'mail', standIns)).toBe('notes/notes');
    // A bare id never reaches into another stand-in.
    expect(panelNamed('notes', 'mail', standIns)).toBe('notes');
    expect(panelNamed('outbox', undefined, standIns)).toBe('outbox');
  });
});
