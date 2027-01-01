/**
 * The examples of a page's playground (the canvas, ShellPicker): the one open as a button of the
 * header, the others in a menu under it, each with what it does, and what opening one costs. It
 * renders what the shell holds and decides nothing; the question asked before edited code is
 * replaced is the frame's strip (replace-question.ts).
 *
 * Its button says what it chooses at every width, where there is no room for the word to a reader of
 * the page alone.
 *
 * A menu, never the browser's own select, which shows no second line per choice. The menu is
 * the page's one (../../view/page/card-menu.tsx).
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import { Text } from 'react-aria-components';
import { Button } from '../../kit/blocks/buttons/button.tsx';
import { CardMenu, CardMenuItem } from '../../view/page/card-menu.tsx';
import type { WebShell } from '../web-shell.ts';

const words = {
  example: 'Example',
  costs: 'Opening another example replaces the code and starts clean.',
  opens: '▾',
} as const;

const choice = 'block rounded-lg px-[11px] py-[9px]';

/** The picker of `shell`'s examples. */
export function ExamplePicker({ shell }: { readonly shell: WebShell }): ReactNode {
  const { open } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  return (
    <CardMenu
      after={<p className="mx-[11px] mt-1.5 mb-[7px] text-[12.5px] text-mute">{words.costs}</p>}
      offset={8}
      onAction={(id) => shell.choose(id)}
      placement="bottom start"
      sized="w-[340px] rounded-xl p-1.5 small:w-[min(340px,86cqw)]"
      trigger={
        <Button>
          <span className="text-mute mid:sr-only">{words.example}</span>
          {open.title}
          <span aria-hidden="true" className="text-mute">
            {words.opens}
          </span>
        </Button>
      }
    >
      {shell.examples.map(({ id, title, description }) => (
        <CardMenuItem
          id={id}
          key={id}
          shaped={`${choice} ${id === open.id ? 'bg-ice-t' : ''}`}
          textValue={title}
        >
          <Text className="block font-medium text-[14px] text-ink" slot="label">
            {title}
          </Text>
          <Text className="text-[13px] text-mute" slot="description">
            {description}
          </Text>
        </CardMenuItem>
      ))}
    </CardMenu>
  );
}
