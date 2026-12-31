/**
 * A schema as a diagram: each declared table a box of its columns, each reference a line from the column that holds it
 * to the column it names. Drawn as SVG laid out in rows of boxes, since the kit has no block for a graph and a schema
 * of an example is a handful of tables; one of hundreds would want a layout of its own.
 *
 * - **A line runs in the gaps, never behind a box:** it leaves its column's row at the side of its box, runs along the
 *   lane between the two columns of boxes, or the one outside them where both boxes stand in one column, and enters
 *   the row it names. Lines sharing a lane run side by side. Rejected: a curve between the two rows, which crosses
 *   whatever box lies between them.
 * - **What points to what is said in words too** (`referencesOf`): a line is no answer for a reader who can't follow it.
 */

import type { ReactNode } from 'react';
import type { TableDeclared } from './discovered.ts';

const boxWidth = 200;
const lineHeight = 22;
const headHeight = 30;
/** Between two boxes, and beside the outer ones: where the lines run. */
const lane = 56;
const perRow = 2;
/** The space under a box's last column, and from a row's top to its text's baseline. */
const boxFoot = 6;
const baseline = 15;
/** How far apart two lines of one lane run. */
const apart = 8;
const inset = 12;

interface Placed {
  readonly table: TableDeclared;
  /** Its column of boxes, from the left. */
  readonly column: number;
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

const heightOf = ({ columns }: TableDeclared) => headHeight + columns.length * lineHeight + boxFoot;

/** Each table's box, in rows of `perRow`, a row as tall as its tallest, a lane on every side. */
function placed(tables: readonly TableDeclared[]): readonly Placed[] {
  const boxes: Placed[] = [];
  let top = 0;
  for (let first = 0; first < tables.length; first += perRow) {
    const row = tables.slice(first, first + perRow);
    for (const [column, table] of row.entries()) {
      boxes.push({
        table,
        column,
        x: lane + column * (boxWidth + lane),
        y: top,
        height: heightOf(table),
      });
    }
    top += Math.max(...row.map(heightOf)) + lane / 2;
  }
  return boxes;
}

export interface Reference {
  /** The column that holds it, as `table.column`. */
  readonly from: string;
  /** The column it names, as `table.column`. */
  readonly to: string;
}

/** Every reference of `tables` to a table among them, in their order. */
export function referencesOf(tables: readonly TableDeclared[]): readonly Reference[] {
  const names = new Set(tables.map(({ name }) => name));
  return tables.flatMap((table) =>
    table.columns.flatMap(({ name, references }) =>
      references !== undefined && names.has(references.table)
        ? [{ from: `${table.name}.${name}`, to: `${references.table}.${references.column}` }]
        : [],
    ),
  );
}

/** The middle of the row of `box`'s column named `name`; of its head where it has no such column. */
function rowOf({ table, y }: Placed, name: string): number {
  const at = table.columns.findIndex((column) => column.name === name);
  return at < 0 ? y + headHeight / 2 : y + headHeight + at * lineHeight + lineHeight / 2;
}

interface Line {
  readonly key: string;
  readonly path: string;
}

/**
 * The lane a line between boxes of the columns `from` and `to` runs along, lanes counted from
 * the left: the one between the two, else the one outside their own, the nearer edge.
 */
function laneOf(from: number, to: number): number {
  if (from !== to) {
    return Math.max(from, to);
  }
  return from === 0 ? 0 : perRow;
}

/**
 * A line per reference, each along a lane: the one between two boxes of different columns, the one outside two of the
 * same. The lines of a lane take turns at its places, from its middle outwards.
 */
function linesOf(boxes: readonly Placed[]): readonly Line[] {
  const taken = new Map<number, number>();
  return boxes.flatMap((box) =>
    box.table.columns.flatMap((column): Line[] => {
      const target = boxes.find(({ table }) => table.name === column.references?.table);
      if (target === undefined || column.references === undefined) {
        return [];
      }
      const laneAt = laneOf(box.column, target.column);
      const turn = taken.get(laneAt) ?? 0;
      taken.set(laneAt, turn + 1);
      const middle = laneAt * (boxWidth + lane) + lane / 2;
      const along = middle + (turn % 2 === 0 ? 1 : -1) * Math.ceil(turn / 2) * apart;
      const sideOf = ({ x }: Placed) => (x < along ? x + boxWidth : x);
      const from = rowOf(box, column.name);
      const to = rowOf(target, column.references.column);
      return [
        {
          key: `${box.table.name}.${column.name}`,
          path: `M ${sideOf(box)} ${from} H ${along} V ${to} H ${sideOf(target)}`,
        },
      ];
    }),
  );
}

/** What a column is, beside its name: its type, that it is of the key, that it points elsewhere. */
function kindOf(table: TableDeclared, column: TableDeclared['columns'][number]): string {
  const parts = [
    table.primaryKey.includes(column.name)
      ? 'key'
      : `${column.type.toLowerCase()}${column.optional ? '?' : ''}`,
    ...(column.references === undefined ? [] : ['ref']),
  ];
  return parts.join(', ');
}

function Box({ table, x, y, height }: Placed): ReactNode {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect className="fill-card stroke-line2" height={height} rx={8} width={boxWidth} />
      <text className="fill-ink font-semibold text-[13px]" x={inset} y={20}>
        {table.name}
      </text>
      <line className="stroke-line" x1={0} x2={boxWidth} y1={headHeight} y2={headHeight} />
      {table.columns.map((column, at) => (
        <g key={column.name} transform={`translate(0, ${headHeight + at * lineHeight + baseline})`}>
          <text className="fill-ink font-mono text-[12px]" x={inset}>
            {column.name}
          </text>
          <text className="fill-mute font-mono text-[12px]" textAnchor="end" x={boxWidth - inset}>
            {kindOf(table, column)}
          </text>
        </g>
      ))}
    </g>
  );
}

const ROWS_OF = 'Rows of';

/**
 * The diagram of `tables`, scrolling sideways in its own box. A box pressed shows its table's rows (`onOpen`): a
 * real button over each, in a `foreignObject`, since an SVG has no button of its own and a `g` given a button's
 * role is none to a keyboard.
 */
export function SchemaDiagram({
  tables,
  onOpen,
}: {
  readonly tables: readonly TableDeclared[];
  readonly onOpen: (table: string) => void;
}): ReactNode {
  const boxes = placed(tables);
  const width = Math.min(tables.length, perRow) * (boxWidth + lane) + lane;
  const height = Math.max(...boxes.map(({ y, height: own }) => y + own)) + 2;
  return (
    <div className="overflow-x-auto rounded-[10px] border border-line2 bg-bg p-3.5">
      <svg
        aria-label={`The schema: ${tables.map(({ name }) => name).join(', ')}`}
        height={height}
        role="img"
        viewBox={`0 -1 ${width} ${height}`}
        width={width}
      >
        {linesOf(boxes).map(({ key, path }) => (
          <path className="fill-none stroke-ice" d={path} key={key} strokeWidth={1.5} />
        ))}
        {boxes.map((box) => (
          <Box key={box.table.name} {...box} />
        ))}
        {boxes.map(({ table: { name }, x, y, height: own }) => (
          <foreignObject height={own} key={name} width={boxWidth} x={x} y={y}>
            <button
              aria-label={`${ROWS_OF} ${name}`}
              className="block size-full cursor-pointer rounded-lg border border-transparent bg-transparent p-0 hover:border-ice-l"
              onClick={() => onOpen(name)}
              type="button"
            />
          </foreignObject>
        ))}
      </svg>
    </div>
  );
}
