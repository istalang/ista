/**
 * A capture-free constant closure belongs to the body that checked it: a generic field default
 * runs in its constructor's instance, and an annotation holding one, on a function or a local one,
 * checks and leaves the program running. What annotation code may hold, and a lambda called through
 * an `annotation` read, are conformance tests (test/conformance/05-declarations/05-annotations/).
 */
import { expect, it } from 'vitest';
import { programGives } from '../../../../../test/main-runs.test-kit.ts';

it('invokes closures from distinct generic defaults, beside annotations holding closures', async () => {
  const main = `enum Action<T: Addable> { Run(cb: fn(T) -> T = fn(x): x + x) }
struct Box<T: Addable> { action: Action<T> = Run() }
struct Tag { action: Action<Int> }
const number: Action<Int> = Run()
const fraction: Box<Float> = Box{}
const alias: Action<Int> = Run(fn(x): x * 2)
fn apply<T: Addable>(action: Action<T>, input: T) -> T:
  match action:
    case Run(f): f(input)
@Tag{action: Run(fn(x): x + 1)}
fn inside() -> Int: 1
live async fn main() -> Bool:
  @Tag{action: alias}
  fn outside() -> Int: 2
  apply(number, 3) == 6 and apply(fraction.action, 1.25) == 2.5 and inside() + outside() == 3`;
  expect(await programGives(main)).toBe(true);
});
