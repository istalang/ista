/**
 * Hover over a bare annotation (`@MustUse` alone, §5.5): the struct it makes covers exactly its
 * name's text, so the name must show there, as the name of the same annotation written with braces
 * does. Each position is compared with the braced form, so a later reading of either that leaves
 * the other behind fails here, in a file's time, where the corpus sweep takes a tier's.
 */

import { describe, expect, it } from 'vitest';
import { hoveredAt } from '../language-service.test-kit.ts';

const declared = ['struct Tag { label: String = "" }', 'struct Of<T> {}'];
const item = 'fn f() -> Int: 1';
const hover = (...lines: readonly string[]) => hoveredAt(...declared, ...lines);

describe('hover over a bare annotation', () => {
  it.each(['@‸MustUse', '@Must‸Use', '@‸Tag', '@Ta‸g', '@‸Of<Int>', '@O‸f<Int>', '@Of<I‸nt>'])(
    'shows %s as the same annotation written with braces, on an item and on a field',
    (marked) => {
      const bare = hover(marked, item);
      expect(bare).toBeDefined();
      expect(bare).toEqual(hover(`${marked}{}`, item));
      expect(hover('struct S:', `  ${marked}`, '  n: Int')?.code).toEqual(bare?.code);
    },
  );

  it('shows the struct its name names, with the type its arguments make', () => {
    expect(hover('@Ta‸g', item)?.code).toEqual([declared[0]]);
    expect(hover('@O‸f<Int>', item)?.code).toEqual(['struct Of<T>', '(type) Of<Int>']);
  });

  it('shows the name where it ends, nothing of the struct made standing in for it', () => {
    expect(hover('@Tag‸', item)?.code).toEqual([declared[0]]);
    expect(hover('@Of<Int‸>', item)?.code).toEqual(['extern struct Int']);
  });
});
