/**
 * A runner given its own import (runner.ts, `ModuleImport`): a host module no address can load,
 * as a page's bundle holds one, is imported through it and stands in as any other, and the
 * program's own module still loads.
 */

import { afterEach, expect, it } from 'vitest';
import { rootHost } from '../../runtime/host/boundary/host-modules.ts';
import { platformImport } from '../../runtime/host/boundary/module-import.ts';
import { int } from '../session/record/statement-record.test-kit.ts';
import { sessionTest } from '../session/session.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { pairedRunner } from './paired-runner.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;
afterEach(() => tested?.close());

it('loads a host module through the import it is given, by the address the build lists', async () => {
  const address = 'bundle:/hosts/doubling.ts';
  const asked: string[] = [];
  const held = { default: { '/pkg/main.double(Int)': (n: bigint) => n * 2n } };
  const build = buildOf(
    program('extern fn double(n: Int) -> Int', 'live async fn main() -> Int: double(21)'),
    [rootHost('/pkg/host/doubling.ts', address)],
  );
  tested = sessionTest(build, {
    runners: () =>
      pairedRunner((url) => {
        asked.push(url);
        return url === address ? Promise.resolve(held) : platformImport(url);
      }),
  });
  await tested.startMain();
  expect((await tested.startIs('main', 'returned')).starts.get('main')?.returned).toEqual(int(42));
  expect(asked).toContain(address);
});
