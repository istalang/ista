/**
 * Rows of things that happened or wait (the canvas, Blocks: list, kv, table): a call, a timer, a
 * statement, each with its number, how it stands, what was passed, and where it leads.
 */

import type { ReactNode } from 'react';

/** The rows of a card, a rule between each. */
export function List({ children }: { readonly children: ReactNode }): ReactNode {
  return <ul className="m-0 list-none p-0">{children}</ul>;
}

export function Item({
  number,
  title,
  mono = false,
  badge,
  sub,
  code,
  actions,
  links,
  on = false,
}: {
  readonly number?: string;
  readonly title: string;
  /** The title is code: a function's name, a statement. */
  readonly mono?: boolean;
  readonly badge?: ReactNode;
  readonly sub?: string;
  /** What was passed and what came back, as code. */
  readonly code?: string | undefined;
  readonly actions?: ReactNode;
  readonly links?: ReactNode;
  /** The row another panel opened this one at. */
  readonly on?: boolean;
}): ReactNode {
  return (
    <li
      aria-current={on ? 'true' : undefined}
      className={`flex flex-col gap-1.5 border-line border-b px-3 py-[11px] last:border-b-0 ${on ? 'bg-ice-t' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {number === undefined ? null : (
          <span className="font-mono text-[12px] text-mute">{number}</span>
        )}
        <span
          className={`wrap-anywhere min-w-0 flex-1 font-medium text-ink ${mono ? 'font-mono text-[13px]' : ''}`}
        >
          {title}
        </span>
        {badge}
      </div>
      {sub === undefined ? null : <div className="wrap-anywhere text-[13px] text-mute">{sub}</div>}
      {code === undefined ? null : (
        <div className="wrap-anywhere whitespace-pre-wrap font-mono text-[12.5px] text-text">
          {code}
        </div>
      )}
      {actions === undefined ? null : (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
      {links === undefined ? null : (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">{links}</div>
      )}
    </li>
  );
}

/** Names and their values, as code: a record's fields, a struct's. */
export function KeyValues({
  rows,
}: {
  readonly rows: readonly { readonly name: string; readonly value: string }[];
}): ReactNode {
  return (
    <dl className="m-0 grid grid-cols-[minmax(80px,auto)_minmax(0,1fr)] gap-x-3.5 gap-y-1.5 px-3 py-[11px] text-[13px]">
      {rows.map(({ name, value }) => (
        <div className="contents" key={name}>
          <dt className="font-mono text-ice">{name}</dt>
          <dd className="wrap-anywhere m-0 font-mono text-[12.5px] text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface Column {
  readonly title: string;
  /** Its type, under its title. */
  readonly type?: string;
  /** Figures, lined up at their ends. */
  readonly numeric?: boolean;
}

/** Rows of values under named columns, scrolling sideways in its own box. */
export function Table({
  columns,
  rows,
  foot,
}: {
  readonly columns: readonly Column[];
  /** Each row's cells, in the columns' order; a cell left out is `none`. */
  readonly rows: readonly (readonly (string | undefined)[])[];
  readonly foot?: string;
}): ReactNode {
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto rounded-[10px] border border-line2 bg-card">
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              {columns.map(({ title, type }) => (
                <th
                  className="whitespace-nowrap border-line2 border-b px-3 py-2 text-left align-top font-medium text-ink"
                  key={title}
                  scope="col"
                >
                  {title}
                  {type === undefined ? null : (
                    <small className="block font-mono font-normal text-[11.5px] text-mute">
                      {type}
                    </small>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a table's rows have no identity but their place.
              <tr className="[&:last-child>td]:border-b-0" key={row}>
                {columns.map(({ title, numeric = false }, at) => (
                  <td
                    className={`whitespace-nowrap border-line border-b px-3 py-2 align-top font-mono text-[12.5px] ${numeric ? 'text-right tabular-nums' : ''} ${cells[at] === undefined ? 'text-mute' : ''}`}
                    key={title}
                  >
                    {cells[at] ?? 'none'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {foot === undefined ? null : <div className="text-[13px] text-mute">{foot}</div>}
    </div>
  );
}
