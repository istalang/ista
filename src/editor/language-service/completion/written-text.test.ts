/**
 * What an accepted item replaces where the cursor writes inside quotes: in an import's or a
 * re-export's path the segment being written, in a String literal the whole text before the cursor,
 * whether a quote or a raw String's `"""` opens it.
 */

import { describe, expect, it } from 'vitest';
import { programAt } from '../language-service.test-kit.ts';
import { completionsAt } from './index.ts';

/** What the items offered at the mark replace: the text from their start to the cursor. */
function replacedAt(...lines: readonly string[]): string | undefined {
  const { program, module, tree, offset } = programAt(...lines);
  const { items, replaces } = completionsAt(program, module, offset, { stdModules: ['time'] });
  return items.length === 0 ? undefined : tree.source.text.slice(replaces.start, offset);
}

const status = "type Status = 'draft' | 'done'";

describe('the text an item offered inside quotes replaces', () => {
  it.each([
    ["from '‸' import x", ''],
    ["from '/st‸' import x", 'st'],
    ["from '/std/ti‸' import x", 'ti'],
    ['from "/std/ti‸" export *', 'ti'],
  ])('is the path segment being written: %s', (line, replaced) => {
    expect(replacedAt(line)).toBe(replaced);
  });

  it.each([
    ["fn f() -> Status: 'dr‸'", 'dr'],
    ['fn f() -> Status: "‸"', ''],
    ['fn f() -> Status: """dr‸"""', 'dr'],
  ])('is the whole text of a String literal before the cursor: %s', (line, replaced) => {
    expect(replacedAt(status, line)).toBe(replaced);
  });
});
