/**
 * A field as the page draws one (the canvas, Forms): what it is called with a hint beside, what
 * is typed or chosen under it, and what it lacks said under that. The one drawing of a text
 * field, for a form's values, a time the clock goes to and a filter alike; in a row with little
 * room its name stands beside it (`isLabelBeside`).
 */

import type { ReactNode } from 'react';
import { Input, Label, TextArea, TextField } from 'react-aria-components';
import { barBox } from './bar-box.ts';

const grid = 'grid gap-[5px] text-[13px] text-ink';
const beside = 'flex flex-wrap items-center gap-x-[9px] gap-y-[5px] text-[13px] text-ink';
const box =
  'min-h-[34px] w-full rounded-[7px] border border-line2 bg-bg px-2.5 py-1.5 font-mono text-[13px] text-ink small:min-h-11';

/** How a field is laid out: in a bar, else its name beside what is typed, else over it. */
const fieldLaid = (stands: 'form' | 'bar', isLabelBeside: boolean): string => {
  if (stands === 'bar') {
    return 'flex min-w-0';
  }
  return isLabelBeside ? beside : grid;
};

const boxLaid = (stands: 'form' | 'bar', isLabelBeside: boolean): string => {
  if (stands === 'bar') {
    return `${barBox} w-[220px] min-w-0 max-w-full`;
  }
  return isLabelBeside ? `${box} min-w-0 flex-1` : box;
};

function Hint({ children }: { readonly children: string | undefined }): ReactNode {
  return children === undefined ? null : (
    <small className="ml-1.5 font-mono text-mute text-xs">{children}</small>
  );
}

function Problem({ children }: { readonly children: string | undefined }): ReactNode {
  return children === undefined ? null : <div className="text-err">{children}</div>;
}

/** Something to fill in that is no text box, under its name: a choice, a list, a struct's fields. */
export function Labelled({
  label,
  hint,
  problem,
  children,
}: {
  readonly label: string;
  /** What goes beside the name, small: its type, or the form it is typed in. */
  readonly hint?: string;
  readonly problem?: string | undefined;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className={grid}>
      <div>
        {label}
        <Hint>{hint}</Hint>
      </div>
      {children}
      <Problem>{problem}</Problem>
    </div>
  );
}

export function TextInput({
  label,
  hint,
  value,
  onChange,
  problem,
  isLabelShown = true,
  placeholder,
  lines = 1,
  stands = 'form',
  isLabelBeside = false,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly problem?: string | undefined;
  /** A field whose place says what it is has its name for a screen reader alone. */
  readonly isLabelShown?: boolean;
  readonly placeholder?: string;
  /** More than one makes it a box of that many lines. */
  readonly lines?: number;
  /** Where it stands: in a form, as wide as its box, or in a bar of the page, low and of its own width. */
  readonly stands?: 'form' | 'bar';
  /** Its name stands beside what is typed, on one line with it, where there is little room. */
  readonly isLabelBeside?: boolean;
}): ReactNode {
  return (
    <TextField
      {...(isLabelShown ? {} : { 'aria-label': label })}
      className={fieldLaid(stands, isLabelBeside)}
      isInvalid={problem !== undefined}
      onChange={onChange}
      value={value}
    >
      {isLabelShown ? (
        <Label>
          {label}
          <Hint>{hint}</Hint>
        </Label>
      ) : null}
      {lines > 1 ? (
        <TextArea className={box} rows={lines} />
      ) : (
        <Input
          className={boxLaid(stands, isLabelBeside)}
          {...(placeholder === undefined ? {} : { placeholder })}
          type="text"
        />
      )}
      {isLabelBeside && problem !== undefined ? (
        <div className="basis-full">
          <Problem>{problem}</Problem>
        </div>
      ) : (
        <Problem>{problem}</Problem>
      )}
    </TextField>
  );
}
