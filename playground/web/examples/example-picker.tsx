/**
 * The examples of a page's playground (the canvas, ShellPicker): the one open as a button of the
 * header, the others in a menu under it, each with what it does, and what opening one costs. It
 * renders what the shell holds and decides nothing; the question asked before edited code is
 * replaced is the frame's strip (replace-question.ts).
 *
 * A button and a list of buttons, as the canvas has them, never the browser's own select: a
 * select shows no second line per choice. Rejected: react-aria's popover, which is drawn at the
 * document's end, outside the frame whose theme and widths the menu is drawn in.
 */

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Button as AriaButton } from 'react-aria-components';
import type { WebShell } from '../web-shell.ts';
import type { Example } from './examples.ts';

const words = {
  example: 'Example',
  costs: 'Opening another example replaces the code and starts clean.',
  opens: '▾',
} as const;

const opener =
  'inline-flex min-h-8 cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-lg border border-line2 bg-raise px-3 py-[5px] font-medium text-[13px] text-ink hover:border-line3 hover:bg-hover small:min-h-11';

/** Closes what `place` holds open on a press outside it and on Escape. */
function useClosing(isOpen: boolean, close: () => void) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const pressed = (event: PointerEvent) => {
      if (event.target instanceof Node && place.current?.contains(event.target) !== true) {
        close();
      }
    };
    const keyed = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };
    document.addEventListener('pointerdown', pressed);
    document.addEventListener('keydown', keyed);
    return () => {
      document.removeEventListener('pointerdown', pressed);
      document.removeEventListener('keydown', keyed);
    };
  }, [isOpen, close]);
  return place;
}

function Choice({
  example,
  isOpen,
  choose,
}: {
  readonly example: Example;
  /** Whether it is the example open. */
  readonly isOpen: boolean;
  readonly choose: (id: string) => void;
}): ReactNode {
  return (
    <AriaButton
      aria-current={isOpen}
      className={`block w-full cursor-pointer rounded-lg border-0 px-[11px] py-[9px] text-left hover:bg-hover ${isOpen ? 'bg-ice-t' : 'bg-transparent'}`}
      onPress={() => choose(example.id)}
    >
      <b className="block font-medium text-[14px] text-ink">{example.title}</b>
      <span className="text-[13px] text-mute">{example.description}</span>
    </AriaButton>
  );
}

/** The picker of `shell`'s examples. */
export function ExamplePicker({ shell }: { readonly shell: WebShell }): ReactNode {
  const { open } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  const [isShown, setIsShown] = useState(false);
  const close = useCallback(() => setIsShown(false), []);
  const place = useClosing(isShown, close);
  const choose = (id: string) => {
    close();
    shell.choose(id);
  };
  return (
    <div className="relative flex-none" ref={place}>
      <AriaButton aria-expanded={isShown} className={opener} onPress={() => setIsShown(!isShown)}>
        <span className="text-mute mid:hidden">{words.example}</span>
        {open.title}
        <span aria-hidden="true" className="text-mute">
          {words.opens}
        </span>
      </AriaButton>
      {isShown ? (
        <div className="absolute top-[calc(100%+8px)] left-0 z-20 w-[340px] rounded-xl border border-line2 bg-card p-1.5 shadow-[0_14px_40px_oklch(0.1_0.01_250/0.45)] small:w-[min(340px,86cqw)]">
          {shell.examples.map((example) => (
            <Choice
              choose={choose}
              example={example}
              isOpen={example.id === open.id}
              key={example.id}
            />
          ))}
          <p className="mx-[11px] mt-1.5 mb-[7px] text-[12.5px] text-mute">{words.costs}</p>
        </div>
      ) : null}
    </div>
  );
}
