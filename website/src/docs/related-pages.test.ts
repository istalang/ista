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

it('lists the pages a page names, an earlier one among them', () => {
  expect(relatedPages('tutorials/payment', ['tutorials/approval', 'how-to/deadlines'])).toEqual([
    'tutorials/approval',
    'how-to/deadlines',
  ]);
});

it('refuses a named page the card after the list links anyway, in any section', () => {
  expect(() => relatedPages('tutorials/payment', ['tutorials/agent'])).toThrow('right after');
  expect(() => relatedPages('how-to/deadlines', ['how-to/reminders'])).toThrow('right after');
});
