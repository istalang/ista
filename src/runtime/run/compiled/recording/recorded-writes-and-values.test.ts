/**
 * What a recording build's run tells beyond the plain cases of recording.test.ts
 * (docs/arch/playground.md, The record): a write that is no assignment to a name, the calls the
 * language makes, a value past its size, and a value that is a context.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../../test/main-programs.test-kit.ts';
import { lines } from '../../../../compiler/parser/parse.test-kit.ts';
import { recordedProgram, runMain } from './recording.test-kit.ts';
import { shownLimits } from './shown.ts';

/** The frame a printed future carries. */
const toldFrame = /"frame":(?<frame>\d+)/u;

/** A line telling the variable `box` of the outermost frame. */
const boxTold = /^ {4}box = /u;

/** A line of a call of the std's, its return's or its name in one. */
const ofStd = /^\s*[<>~] \/std\//u;
/** The function a line's call is of, with no type arguments. */
const callOf = /^\s*> (?<name>[\w/.]+)/u;

describe('what a recording build of main tells', () => {
  it('tells a write through a field, an index, a pattern and a reference a call was given', async () => {
    const recorded = recordedProgram(
      lines(
        'struct Point { x: Int, y: Int }',
        'fn grow(p: &Point, by: Int):',
        '  p.x += by',
        'live async fn main() -> Int:',
        '  let p = Point{x: 1, y: 2}',
        '  p.x = 5',
        '  grow(&p, 10)',
        '  let xs = [1, 2]',
        '  xs[0] = 9',
        '  let (a, b) = (p.x, xs[0])',
        '  for (key, value) in ["k": a]:',
        '    b += value',
        '  a + b',
      ),
    );
    await runMain(recorded);
    expect(recorded.printed('main')).toEqual([
      '> /pkg/main.main()',
      '  5| let p = Point{x: 1, y: 2}',
      '    p = /pkg/main.Point{1, 2}',
      '  6| p.x = 5',
      '    p = /pkg/main.Point{5, 2}',
      '  7| grow(&p, 10)',
      '  > /pkg/main.grow(/pkg/main.Point{5, 2}, 10)',
      '      p = /pkg/main.Point{5, 2}',
      '      by = 10',
      '    3| p.x += by',
      '      p = /pkg/main.Point{15, 2}',
      '  < /pkg/main.grow ()',
      '    p = /pkg/main.Point{15, 2}',
      '  8| let xs = [1, 2]',
      '    xs = [1, 2]',
      '  9| xs[0] = 9',
      '    xs = [9, 2]',
      '  10| let (a, b) = (p.x, xs[0])',
      '    a = 15',
      '    b = 9',
      '  11| for (key, value) in ["k": a]:',
      '  > /std/prelude.iterate<String, Int>({"k": 15})',
      '  < /std/prelude.iterate<String, Int> fn /std/prelude._cursor<(String,Int)>.next',
      '  11| for (key, value) in ["k": a]:',
      '  > /std/prelude.iterate<String, Int>.lambda(0)',
      '  < /std/prelude.iterate<String, Int>.lambda ("k", 15)',
      '    key = "k"',
      '    value = 15',
      '  12| b += value',
      '    b = 24',
      '  11| for (key, value) in ["k": a]:',
      '  13| a + b',
      '< /pkg/main.main 39',
    ]);
  });

  it('tells what a `case` binds as a statement of its own, on the arm that won', async () => {
    const recorded = recordedProgram(
      lines(
        'live async fn seven() -> Int: 7',
        'live async fn main() -> Int:',
        '  let chosen = await select:',
        '    case seven() as got:',
        '      got + 1',
        '    case seven(): 0',
        '  chosen',
      ),
    );
    await runMain(recorded);
    // What the std ran to choose is its own.
    const printed = recorded.printed('main').filter((line) => !ofStd.test(line));
    expect(printed).toEqual([
      '> /pkg/main.main()',
      '  3| let chosen = await select:',
      '  > /pkg/main.seven()',
      '    1| live async fn seven() -> Int: 7',
      '  < /pkg/main.seven 7',
      '  > /pkg/main.seven()',
      '    1| live async fn seven() -> Int: 7',
      '  < /pkg/main.seven 7',
      '  4| case seven() as got:',
      '    got = 7',
      '  5| got + 1',
      '    chosen = 8',
      '  7| chosen',
      '< /pkg/main.main 8',
    ]);
  });

  it('tells a write to a shared struct a variable holds inside another value', async () => {
    const recorded = recordedProgram(
      lines(
        'shared struct Bin { items: Array<Int> }',
        'struct Box { bin: Bin }',
        'fn add(xs: &Array<Int>, n: Int):',
        '  xs.push(n)',
        'live async fn main() -> Int:',
        '  let box = Box{bin: new Bin{items: [1]}}',
        '  add(&box.bin->items, 2)',
        '  box.bin->items = [3]',
        '  box.bin->items.push(4)',
        '  1',
      ),
    );
    await runMain(recorded);
    const box = (items: string) => `/pkg/main.Box{shared /pkg/main.Bin {${items}}}`;
    expect(recorded.printed('main').filter((line) => boxTold.test(line))).toEqual([
      `    box = ${box('[1]')}`,
      `    box = ${box('[1, 2]')}`,
      `    box = ${box('[3]')}`,
      `    box = ${box('[3, 4]')}`,
    ]);
  });

  it('tells a variable another call wrote while its frame waited, before its next statement', async () => {
    const recorded = recordedProgram(
      lines(
        "from '/std/time' import * as time",
        'live async fn main() -> Int:',
        '  let n = 0',
        '  live async fn bump():',
        '    await time.delay(1s)',
        '    n += 1',
        '  const pending = bump()',
        '  await pending',
        '  const seen = n',
        '  seen',
      ),
    );
    await runMain(recorded);
    const printed = recorded.printed('main');
    const waited = printed.slice(
      printed.indexOf('  8| await pending'),
      printed.indexOf('  9| const seen = n'),
    );
    // What `main`'s own frame holds of `n` as the wait is over, not what `bump`'s frame told of it.
    expect(waited.findLast((line) => line.startsWith('    n = '))).toBe('    n = 1');
  });

  it('leaves out the natives the language calls for an operator, and tells what it calls in Ista', async () => {
    const recorded = recordedProgram(
      lines(
        "from '/std/time' import * as time",
        'live async fn main() -> String:',
        '  const wait = 1s + 2s',
        '  const has = 2 in [1, 2]',
        '  let sum = 0',
        '  for x in [1, 2]: sum += x',
        '  await time.delay(wait)',
        '  const label = `${sum} of ${has}`',
        '  label',
      ),
    );
    await runMain(recorded);
    const called = recorded
      .printed('main')
      .flatMap((line) => callOf.exec(line)?.groups?.name ?? []);
    // `sum += x` adds two whole numbers by a native; the rest run code of the std's.
    expect([...new Set(called)]).toEqual([
      '/pkg/main.main',
      '/std/time.op_add',
      '/std/prelude.includes',
      '/std/prelude.iterate',
      '/std/time.delay',
      '/std/prelude.onAwait',
      '/std/prelude.toString',
      '/std/prelude.join',
    ]);
  });

  it('cuts a whole number past a size as it cuts a text', async () => {
    const recorded = recordedProgram(
      lines('live async fn main() -> Bool:', '  const huge = 7 ** 20000', '  huge > 0'),
    );
    await runMain(recorded);
    const [huge] = recorded
      .events('main')
      .flatMap((event) => (event.kind === 'set' ? [event] : []));
    // 7 ** 20000 has 16,902 digits: told whole, each statement writing one copies it into the record.
    expect(JSON.stringify(huge?.value, (_, part: unknown) => String(part)).length).toBeLessThan(
      shownLimits.text * 2,
    );
  });

  it('tells a call into a context, held in a variable, as a reference to that context', async () => {
    const recorded = recordedProgram(
      lines(
        runtimeImport,
        "from '/std/time' import * as time",
        'ista async fn work(by: Int) -> Int:',
        '  await time.delay(1s)',
        '  by + 1',
        'live async fn main() -> Int:',
        '  const rt = await runtime.Runtime.open(runtime.hostStore())',
        '  const pending = rt.call("c") work(1)',
        '  const ran = runtime.run("r") work(2)',
        '  _ = await pending',
        '  await ran',
      ),
    );
    await runMain(recorded);
    const { definition } = recorded;
    const held = (name: string) => {
      const sets = recorded.own('main').flatMap((event) => (event.kind === 'set' ? [event] : []));
      const main = definition.functions.find((entry) => entry.name === '/pkg/main.main');
      const variables = main?.kind === 'code' ? (main.variables ?? []) : [];
      return JSON.stringify(sets.find((set) => variables[set.variable]?.name === name)?.value);
    };
    // Each is a reference by what it is of (../../../observer/record.ts `of`), so whoever reads the
    // record can show that context as it is now.
    expect(held('pending')).toContain('"of":{"kind":"instance","instance":"c"}');
    // `run` opens the store before it calls: its future is a library call's, whose frame says the
    // context once it calls into it, so no reader knows `run` by name.
    const ran = toldFrame.exec(held('ran'))?.groups?.frame;
    expect(ran).toBeDefined();
    expect(
      recorded
        .events('main')
        .flatMap((event) => (event.kind === 'of' && event.frame === Number(ran) ? [event.of] : [])),
    ).toContainEqual({ kind: 'instance', instance: 'r' });
  });

  it('tells an instance a spawn made, held in a variable, by the name the host knows it by', async () => {
    const recorded = recordedProgram(
      lines(
        runtimeImport,
        "from '/std/time' import * as time",
        'ista async fn other(by: Int) -> Int:',
        '  await time.delay(1s)',
        '  by',
        'ista async fn work() -> Int:',
        '  const child = spawn other(3)',
        '  await time.delay(1s)',
        '  1',
        'live async fn main() -> Int: await runtime.run("k") work()',
      ),
    );
    await runMain(recorded);
    const sets = recorded
      .own('k', 'durable')
      .flatMap((event) => (event.kind === 'set' ? [event.value] : []));
    expect(sets).toMatchObject([{ kind: 'instance', name: 'k/1' }]);
  });
  it("says a `delegate`'s future is of its job, at the call its author wrote", async () => {
    const recorded = recordedProgram(
      lines(
        runtimeImport,
        'live async fn noted(n: Int) -> Int: n + 1',
        'ista async fn order() -> Int:',
        '  const later = runtime.delegate noted(1)',
        '  await later',
        'live async fn main() -> Int: await runtime.run("k") order()',
      ),
    );
    await runMain(recorded);
    const events = recorded.events('k', 'durable');
    const said = events.flatMap((event) => (event.kind === 'of' ? [event] : []));
    expect(said.map(({ of }) => of)).toEqual([{ kind: 'job', job: 0 }]);
    // Of the call `order` wrote (`at`), the std's own: the one its line holds the future of.
    const written = events.find((event) => event.kind === 'call' && event.frame === said[0]?.frame);
    expect(written).toMatchObject({ kind: 'call', at: expect.any(Number) });
  });
});
