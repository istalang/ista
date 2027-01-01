/** JavaScript as lines of coloured pieces, in the colours the docs' code blocks give it. */

import { codeToTokens } from 'shiki';
import { docsTheme } from '../../code-blocks/shiki-theme.ts';
import type { Lines } from './lines.ts';

export async function scriptLines(code: string): Promise<Lines> {
  const { tokens } = await codeToTokens(code, { lang: 'javascript', theme: docsTheme });
  return tokens.map((line) =>
    line.map(({ content, color }) =>
      color === undefined ? { text: content } : { text: content, color },
    ),
  );
}
