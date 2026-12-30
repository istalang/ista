/**
 * The field a file or a folder is named in, in the row it will have or has (explorer-tree.tsx):
 * Enter takes the name, Escape and leaving it empty give it up. Why a name is refused is said
 * under it as it is typed, and it is taken by nothing until it may be.
 */

import { type ReactNode, useRef, useState } from 'react';

export function NameField({
  label,
  initial = '',
  whyNot,
  onName,
  onLeave,
}: {
  readonly label: string;
  /** The name it has, where it is renamed. */
  readonly initial?: string;
  /** Why a name typed is refused; undefined for one that is taken. */
  readonly whyNot: (typed: string) => string | undefined;
  readonly onName: (typed: string) => void;
  readonly onLeave: () => void;
}): ReactNode {
  const [typed, setTyped] = useState(initial);
  // Taken or left once: the field going is heard as its being left too.
  const isDone = useRef<boolean>(false);
  const why = typed === '' || typed === initial ? undefined : whyNot(typed);
  const once = (done: () => void) => {
    if (!isDone.current) {
      isDone.current = true;
      done();
    }
  };
  /** Takes the name typed; one left empty, or as it was, gives the naming up. */
  const take = () => once(typed === '' || typed === initial ? onLeave : () => onName(typed));
  return (
    <span className="relative min-w-0 flex-1">
      <input
        aria-invalid={why !== undefined}
        aria-label={label}
        className={`h-[22px] w-full rounded-[3px] border bg-bg px-1 font-mono text-[12.5px] text-ink outline-none ${why === undefined ? 'border-ice' : 'border-err'}`}
        onBlur={() => (why === undefined ? take() : once(onLeave))}
        onChange={({ target }) => setTyped(target.value)}
        // The tree gives the focus that comes into it to a row, and has uses of its own for keys.
        onFocus={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter' && why === undefined) {
            take();
          } else if (event.key === 'Escape') {
            once(onLeave);
          }
        }}
        ref={(field) => {
          if (field !== null && field.dataset.begun === undefined) {
            field.dataset.begun = '';
            field.focus();
            // The name without its suffix, which is what is changed.
            const dot = initial.lastIndexOf('.');
            field.setSelectionRange(0, dot > 0 ? dot : initial.length);
          }
        }}
        spellCheck={false}
        value={typed}
      />
      {why === undefined ? null : (
        <span
          className="absolute top-full right-0 left-0 z-5 border border-err border-t-0 bg-card px-1.5 py-1 text-err text-xs whitespace-normal"
          role="alert"
        >
          {why}
        </span>
      )}
    </span>
  );
}
