/** A program's lines, numbered, with the one the page is talking about marked. */

import type { ColoredPiece } from './colored-lines.ts';
import type { Lines, Tone } from './lines.ts';

interface CodeLinesProps {
  readonly lines: Lines;
  /** The index of the marked line. */
  readonly marked?: number | undefined;
  readonly tone?: Tone | undefined;
  /** The number of the first line, where the lines are a piece of a file. */
  readonly first?: number | undefined;
  /** Drawn as a still of the playground's editor, which nothing scrolls. */
  readonly isStill?: boolean | undefined;
}

export function CodeLines({
  lines,
  marked,
  tone = 'ice',
  first = 1,
  isStill = false,
}: CodeLinesProps) {
  return (
    // Code wider than its box scrolls, so the keyboard must reach it.
    <pre class={isStill ? 'program still' : 'program'} tabIndex={isStill ? undefined : 0}>
      <code>
        {lines.map((pieces, index) => {
          const { indent, statement } = indented(pieces);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a program's lines never move.
            <span key={index} class="program-line" data-tone={index === marked ? tone : undefined}>
              <span class="program-number" aria-hidden="true">
                {first + index}
              </span>
              <span class="program-text">
                {indent}
                <span class="program-statement">
                  {statement.map(({ text, color }, column) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: nor do a line's pieces.
                    <span key={column} style={color === undefined ? undefined : { color }}>
                      {text}
                    </span>
                  ))}
                </span>
              </span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}

/** A line's indentation apart from what it says, which is what a marked line lights. */
function indented(pieces: readonly ColoredPiece[]): {
  readonly indent: string;
  readonly statement: readonly ColoredPiece[];
} {
  const [head, ...rest] = pieces;
  if (head === undefined || head.color !== undefined) {
    return { indent: '', statement: pieces };
  }
  const said = head.text.trimStart();
  return {
    indent: head.text.slice(0, head.text.length - said.length),
    statement: said === '' ? rest : [{ text: said }, ...rest],
  };
}
