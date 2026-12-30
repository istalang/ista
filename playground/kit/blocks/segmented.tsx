/**
 * One choice of a few, all in sight (the canvas, Blocks: tabs): the Code and Panels switch, a
 * form's ways to answer, a filter's levels.
 *
 * Buttons that say which is pressed, never a tab list: what they switch is not always a panel
 * below them, and a press on the one that is on changes nothing.
 */

import type { ReactNode } from 'react';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';

export interface Choice<Id extends string> {
  readonly id: Id;
  readonly title: string;
}

export function Segmented<Id extends string>({
  label,
  choices,
  chosen,
  onChoose,
  wide = false,
}: {
  /** What is being chosen, for a reader that sees no layout. */
  readonly label: string;
  readonly choices: readonly Choice<Id>[];
  /** None while nothing is chosen yet. */
  readonly chosen: Id | undefined;
  readonly onChoose: (id: Id) => void;
  /** Takes its box's width, each choice an equal share. */
  readonly wide?: boolean;
}): ReactNode {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className={`${wide ? 'flex w-full' : 'inline-flex self-start'} max-w-full gap-0.5 overflow-x-auto rounded-[9px] border border-line bg-bg p-[3px]`}
      disallowEmptySelection={true}
      onSelectionChange={(keys) => {
        const [next] = keys;
        if (next !== undefined) {
          onChoose(next as Id);
        }
      }}
      selectedKeys={chosen === undefined ? [] : [chosen]}
      selectionMode="single"
    >
      {choices.map(({ id, title }) => (
        <ToggleButton
          className={`cursor-pointer whitespace-nowrap rounded-md border-0 px-2.5 py-1 text-[12.5px] small:min-h-11 ${wide ? 'flex-1' : ''} ${id === chosen ? 'bg-hover text-ink' : 'bg-transparent text-mute hover:text-ink'}`}
          id={id}
          key={id}
        >
          {title}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
