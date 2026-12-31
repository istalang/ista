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
 * the page's one widget library's, drawn inside the frame (../../view/page/frame-portal.ts).
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import { Menu, MenuItem, MenuTrigger, Popover, Text } from 'react-aria-components';
import { Button } from '../../kit/blocks/button.tsx';
import { useFramePortal } from '../../view/page/frame-portal.ts';
import type { WebShell } from '../web-shell.ts';

const words = {
  example: 'Example',
  costs: 'Opening another example replaces the code and starts clean.',
  opens: '▾',
} as const;

const choice =
  'block cursor-pointer rounded-lg px-[11px] py-[9px] outline-none data-[focused]:bg-hover data-[hovered]:bg-hover';

/** The picker of `shell`'s examples. */
export function ExamplePicker({ shell }: { readonly shell: WebShell }): ReactNode {
  const { open } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  const { placed, portal } = useFramePortal();
  return (
    <div className="flex-none" ref={placed}>
      <MenuTrigger>
        <Button>
          <span className="text-mute mid:sr-only">{words.example}</span>
          {open.title}
          <span aria-hidden="true" className="text-mute">
            {words.opens}
          </span>
        </Button>
        <Popover
          className="w-[340px] rounded-xl border border-line2 bg-card p-1.5 shadow-[0_14px_40px_oklch(0.1_0.01_250/0.45)] small:w-[min(340px,86cqw)]"
          offset={8}
          placement="bottom start"
          {...portal}
        >
          <Menu className="outline-none" onAction={(id) => shell.choose(String(id))}>
            {shell.examples.map(({ id, title, description }) => (
              <MenuItem
                className={`${choice} ${id === open.id ? 'bg-ice-t' : ''}`}
                id={id}
                key={id}
                textValue={title}
              >
                <Text className="block font-medium text-[14px] text-ink" slot="label">
                  {title}
                </Text>
                <Text className="text-[13px] text-mute" slot="description">
                  {description}
                </Text>
              </MenuItem>
            ))}
          </Menu>
          <p className="mx-[11px] mt-1.5 mb-[7px] text-[12.5px] text-mute">{words.costs}</p>
        </Popover>
      </MenuTrigger>
    </div>
  );
}
