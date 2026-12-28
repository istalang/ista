import { expect, it } from 'vitest';
import { relatedSection } from './related-pages.ts';

const heads = new Map([
  ['how-to/deadlines', { title: 'Deadlines', description: 'What ends a wait.' }],
]);
const headOf = (slug: string) => heads.get(slug) ?? { title: '', description: '' };

it('lists each related page by its own title and description', () => {
  expect(relatedSection(['how-to/deadlines'], headOf)).toContain(
    '\n- [Deadlines](/how-to/deadlines/): What ends a wait.',
  );
});

it('ends a page that names none with nothing', () => {
  expect(relatedSection([], headOf)).toBe('');
});
