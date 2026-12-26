/**
 * The third way out of a kept plain parameter (§6.1): 5180 offers reading the fields first only
 * where doing so ends the keep, the parameter used for nothing but fields no keep follows.
 */

import { describe, expect, it } from 'vitest';
import { reportedMessages } from '../../check.test-kit.ts';

const declared = [
  'struct Order { id: String, total: Int, lines: Array<String> }',
  'shared struct Jobs { all: Array<fn() -> Bool> = [] }',
  'fn charge(id: String, total: Int) -> Bool: total > 0',
  'fn count(lines: Array<String>) -> Int: lines.length()',
  'fn shown(id: String) -> Bool: id != ""',
  'fn whole(order: Order) -> Bool: order.total > 0',
  'fn id(text: String) -> String: text',
];

/**
 * The 5180 messages of `body`, the body of a function taking `order: Order`, the `jobs` it keeps
 * closures in and `others`, more parameters.
 */
function keptMessagesBeside(others: string, ...body: readonly string[]): readonly string[] {
  const subject = [
    `fn subject(order: Order, jobs: Jobs${others}):`,
    ...body.map((line) => `  ${line}`),
  ];
  const { codes, messages } = reportedMessages(...declared, ...subject);
  return messages.filter((_, index) => codes[index] === 5180);
}

function keptMessages(...body: readonly string[]): readonly string[] {
  return keptMessagesBeside('', ...body);
}

const offer = "or read the fields first: 'const id = order.id'";

describe('a kept plain parameter read only for its fields', () => {
  it('offers reading the fields first where a kept closure reads nothing else of it', () => {
    const messages = keptMessages('jobs->all.push(fn(): charge(order.id, order.total))');
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("write 'esc order', keep a clone(order), ");
    expect(messages[0]).toContain(offer);
  });

  it('offers it where the body reads such fields outside the closure too', () => {
    const [message] = keptMessages(
      'const isShown = shown(order.id)',
      'jobs->all.push(fn(): isShown and charge(order.id, order.total))',
    );
    expect(message).toContain(offer);
  });

  const charging = 'jobs->all.push(fn(): charge(order.id, order.total))';

  it('names a field whose name the function declares nothing by', () => {
    const [taken] = keptMessagesBeside(', id: String', charging);
    expect(taken).toContain("or read the fields first: 'const total = order.total'");
    const [local] = keptMessages('const id = "a"', `${charging.slice(0, -1)} and shown(id))`);
    expect(local).toContain("or read the fields first: 'const total = order.total'");
    const [inside] = keptMessages(
      'jobs->all.push(fn() -> Bool {',
      '  const id = "a"',
      '  shown(id) and charge(order.id, order.total)',
      '})',
    );
    expect(inside).toContain("or read the fields first: 'const total = order.total'");
  });

  it('names no field a function the body calls is named by', () => {
    const [message] = keptMessages('jobs->all.push(fn(): charge(id(order.id), order.total))');
    expect(message).toContain("or read the fields first: 'const total = order.total'");
  });

  it('offers only esc and a clone where every field read is a name taken', () => {
    const [message] = keptMessagesBeside(', id: String, total: Int', charging);
    expect(message).toContain("write 'esc order', or keep a clone(order)");
  });

  it.each([
    ['the closure reads a field a keep follows', ['jobs->all.push(fn(): count(order.lines) > 0)']],
    [
      'the body reads such a field outside the closure',
      ['const n = order.lines.length()', 'jobs->all.push(fn(): charge(order.id, order.total + n))'],
    ],
    [
      'the body uses the parameter whole',
      ['const ok = whole(order)', 'jobs->all.push(fn(): ok and charge(order.id, order.total))'],
    ],
    ['the closure uses the parameter whole', ['jobs->all.push(fn(): whole(order))']],
  ])('offers only esc and a clone where %s', (_, body) => {
    const [message] = keptMessages(...body);
    expect(message).toContain("write 'esc order', or keep a clone(order)");
    expect(message).not.toContain('read the fields first');
  });
});
