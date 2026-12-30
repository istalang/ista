/**
 * The functions a person starts by hand (own-starts.ts): of all a build's interface lists, the
 * program's own. The shop's, among a library's hundreds: examples/orm/page/shop-example.slow.test.ts.
 */

import { describe, expect, it } from 'vitest';
import type { InterfaceStart } from '../../definition/formats/interface.ts';
import { buildOf, program } from '../testing/fixture.test-kit.ts';
import { ownStarts } from './own-starts.ts';

const own = program(
  'struct Home { id: Int }',
  'fn Home.read(id: Int) -> Int: id',
  'fn Home._kept(id: Int) -> Int: id',
  'fn _helper() -> Int: 1',
  'ista async fn work(n: Int) -> Int: n',
  'live async fn main() -> Int: 1',
);

describe("a program's own starts", () => {
  it('are those of its own package that are not private, in the order listed', () => {
    const build = buildOf(own);
    if (build.kind !== 'built') {
      throw new Error(JSON.stringify(build.diagnostics));
    }
    const [main] = build.interface.starts.filter(({ key }) => key === '/pkg/main.main()');
    const elsewhere = (key: string, module: string): InterfaceStart => ({
      ...(main as InterfaceStart),
      key,
      location: `${module}:1:1`,
    });
    const described = {
      ...build.interface,
      starts: [
        elsewhere('/lib/orm/sql/query.run()', '/lib/orm/sql/query'),
        ...build.interface.starts,
        elsewhere('/std/text.trim(String)', '/std/text'),
      ],
    };
    expect(build.interface.starts.map(({ key }) => key)).toContain('/pkg/main._helper()');
    expect(ownStarts(described).map(({ key }) => key)).toEqual([
      '/pkg/main.Home.read(Int)',
      '/pkg/main.main()',
      '/pkg/main.work(Int)',
    ]);
  });
});
