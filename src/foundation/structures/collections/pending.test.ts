import { expect, it } from 'vitest';
import { Pending } from './pending.ts';

it('answers each ask by its id, whatever order the answers come in, and once', async () => {
  const pending = new Pending<number, string>();
  const asked: number[] = [];
  const answers = [1, 2].map((id) => pending.answerTo(id, () => asked.push(id)));
  expect(asked).toEqual([1, 2]);
  pending.settle(2, 'two');
  pending.settle(2, 'two again');
  pending.settle(3, 'nobody asked');
  expect(pending.isAny).toBe(true);
  pending.settle(1, 'one');
  expect(await Promise.all(answers)).toEqual(['one', 'two']);
  expect(pending.isAny).toBe(false);
});

it('answers one asked and answered in the same breath', async () => {
  const pending = new Pending<string, number>();
  expect(await pending.answerTo('now', () => pending.settle('now', 7))).toBe(7);
});

it('settles all that wait when the other side is lost, and not what is asked as they are', () => {
  const pending = new Pending<number, string>();
  const heard: string[] = [];
  pending.hear(1, (answer) => {
    heard.push(answer);
    pending.hear(3, (later) => heard.push(later));
  });
  pending.hear(2, (answer) => heard.push(answer));
  pending.settleAll('lost');
  expect(heard).toEqual(['lost', 'lost']);
  expect(pending.isAny).toBe(true);
});
