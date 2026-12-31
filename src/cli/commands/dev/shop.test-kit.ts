/**
 * A shop linking a kit that lies beside it (project/packages/packages.test-kit.ts), started as
 * `ista dev` starts a project: a program of two files of its own and a library's, for what a page
 * does to a project's files and what its editor asks of them.
 */

import { join } from 'node:path';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { resultOf } from '../../../playground/protocol/page-commands.ts';
import { shopLinkingKit } from '../../../project/packages/packages.test-kit.ts';
import { startedProject } from './dev-playground.test-kit.ts';

export const main = [
  "from '/lib/kit/api' import doubled",
  "from './prices' import price",
  'live async fn main() -> Int: doubled(price)',
  '',
].join('\n');
export const prices = 'const price: Int = 2\n';
/** The shop's own files, as they are listed. */
export const own = ['main.ista', 'package-lock.ista', 'package.ista', 'prices.ista'];

/** A shop linking a kit that lies beside it, started: its page, and where the two lie. */
export async function startedShop() {
  const root = tempProject({ ...shopLinkingKit(main), 'shop/prices.ista': prices });
  const shop = join(root, 'shop');
  const { page, playground } = await startedProject(shop, { entry: 'main.ista' });
  await page.until('the first build', ({ build }) => build?.taken !== undefined);
  const listed = async () => {
    const files = resultOf(await page.view.send({ kind: 'files' }));
    if (files === undefined) {
      throw new Error('The files were not listed.');
    }
    return files;
  };
  const save = (file: string, text: string, of: string | undefined) =>
    page.view.send({ kind: 'save', file, text, of });
  return { root, shop, page, playground, listed, save };
}
