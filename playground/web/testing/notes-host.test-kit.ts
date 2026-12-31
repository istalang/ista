/**
 * A second stand-in for the web shell's tests, beside the fixture's mail: the host module of an
 * example of its own, so a test sees one example's host modules replace another's. It keeps the
 * notes it is given and shows how many.
 */

import type { Base, PlaygroundPart } from '@istalang/ista/playground';

const notes: string[] = [];
let base: Base | undefined;

export default {
  '/pkg/main.note(String)': (text: string) => {
    notes.push(text);
    base?.publish({ notes: [...notes] });
    return BigInt(notes.length);
  },
};

export const playground: PlaygroundPart = {
  id: 'notes',
  summary: 'Notes, kept in memory',
  connect: (given) => {
    base = given;
    given.publish({ notes: [] });
  },
  panels: [
    {
      id: 'notes',
      title: 'Notes',
      place: { at: 'side', icon: 'list' },
      page: './notes-panel.test-kit.tsx',
    },
  ],
};
