/**
 * A name written at a cursor read off the tree as it stands (language-service/completion/
 * placeholder/parse.ts), over the corpus: wherever a request parses nothing again, the nodes
 * holding the name are those the placeholder's parse puts there, each of its kind and at its start.
 * A word the grammar reads as more than a name somewhere, were the rule to miss it, shows here as a
 * chain of other nodes.
 *
 * A cursor stands at the end of a name and inside it. Each site parses its module once, so the
 * sites are dealt round the slices one in `stride`, by their place in the corpus, never at random:
 * every word of the corpus stands at many of them.
 */

import { describe, expect, it } from 'vitest';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import { extentIn } from '../../../compiler/syntax/tree/traversal.ts';
import { cursorAt } from '../../language-service/completion/cursor.ts';
import {
  type PlaceholderParse,
  parsedWithPlaceholder,
  placeholderParse,
} from '../../language-service/completion/placeholder/parse.ts';
import { checkedModule } from '../../language-service/reading/checked-module.ts';
import { codeTokensOf } from '../../language-service/reading/tokens.ts';
import {
  type CorpusSweep,
  programDocuments as documents,
  corpusProgram as program,
} from '../corpus-client.test-kit.ts';

/** Of the corpus's names, how many stand between two swept. */
const stride = 16;

/** The nodes holding the placeholder, each as its kind and where it starts. */
function shapeOf({ tree, chain }: PlaceholderParse): string {
  return chain.map((node) => `${node.kind}@${extentIn(tree, node).start}`).join(' > ');
}

/** Registers the documents `slice` runs. */
export const standingNamesSweep: CorpusSweep = (slice) => {
  describe('a name read off the tree as it stands, over the corpus', () => {
    it.each(slice.of(documents))(
      '$name',
      ({ module }) => {
        const checked = checkedModule(program, module);
        const names = checked
          ? codeTokensOf(checked.tree).filter(({ kind }) => kind === 'identifier')
          : [];
        const apart = names
          .filter((_, index) => index % stride === 0)
          .flatMap(({ span }) => [...new Set([span.end, span.start + 1])])
          .flatMap((offset) => {
            const cursor = checked && cursorAt(checked, offset, undefined, []);
            const standing = cursor && placeholderParse(cursor);
            if (cursor === undefined || standing?.tree !== cursor.tree) {
              return [];
            }
            const [read, parsed] = [shapeOf(standing), shapeOf(parsedWithPlaceholder(cursor))];
            return read === parsed ? [] : [`${offset}: ${read}, parsed as ${parsed}`];
          });
        expect(apart).toEqual([]);
      },
      longTestTimeout,
    );
  });
};
