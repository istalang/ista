import { expect, it } from 'vitest';
import { relatedPages, relatedSection } from './related-pages.ts';

const heads = new Map([
  ['how-to/deadlines', { title: 'Deadlines', description: 'What ends a wait.' }],
]);
const headOf = (slug: string) => heads.get(slug) ?? { title: '', description: '' };

it('lists each page a page leads to by its own title and description', () => {
  expect(relatedSection(['how-to/deadlines'], headOf)).toContain(
    '\n- [Deadlines](/how-to/deadlines/): What ends a wait.',
  );
});

it('ends a page that leads nowhere with nothing', () => {
  expect(relatedSection([], headOf)).toBe('');
});

it('leads from a page read in order to the one after it, then to those it names', () => {
  expect(relatedPages('tutorials/approval', ['how-to/deadlines'])).toEqual([
    'tutorials/payment',
    'how-to/deadlines',
  ]);
  expect(relatedPages('how-to/deadlines', ['how-to/reminders'])).toEqual(['how-to/reminders']);
});

it('leads back to an earlier page that a page names', () => {
  expect(relatedPages('tutorials/payment', ['tutorials/approval'])).toEqual([
    'tutorials/agent',
    'tutorials/approval',
  ]);
});

it('refuses a named page the reader is led to anyway', () => {
  expect(() => relatedPages('tutorials/payment', ['tutorials/agent'])).toThrow('right after');
});
