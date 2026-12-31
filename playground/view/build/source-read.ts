/**
 * A source file read of the session, of one a page holds no text of: one reading for both shells,
 * failing with why the session refused it, so each says so where it shows what it cannot.
 */

import { type Commands, refusalOf, resultOf, type View } from '@istalang/ista/playground';

/** The file `file` as the build in use of `view`'s session read it; fails saying why it has none. */
export async function sourceRead(view: View, file: string): Promise<Commands['source']['result']> {
  const answer = await view.send({ kind: 'source', file });
  const source = resultOf(answer);
  if (source === undefined) {
    throw new Error(refusalOf(answer) ?? 'The playground was restarted.');
  }
  return source;
}
