/**
 * One choice of several, in a box that opens a list: where a bar has no room for every choice in
 * sight (`Segmented` otherwise). The browser's own `select`, so a touch screen and a keyboard get
 * the list they know, and the page draws none of its own over its bars.
 */

import type { ReactNode } from 'react';
import type { Choice } from '../segmented.tsx';
import { barBox } from './bar-box.ts';

export function Picked<Id extends string>({
  label,
  choices,
  chosen,
  onChoose,
}: {
  /** What is being chosen, for a reader that sees no layout. */
  readonly label: string;
  readonly choices: readonly Choice<Id>[];
  readonly chosen: Id;
  readonly onChoose: (id: Id) => void;
}): ReactNode {
  return (
    <select
      aria-label={label}
      className={`${barBox} cursor-pointer`}
      onChange={({ target }) => onChoose(target.value as Id)}
      value={chosen}
    >
      {choices.map(({ id, title }) => (
        <option key={id} value={id}>
          {title}
        </option>
      ))}
    </select>
  );
}
