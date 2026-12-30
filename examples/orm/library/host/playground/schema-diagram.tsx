/**
 * A schema as a diagram: each declared table a box of its columns, each reference a line from the column that holds it
 * to the table it names. Drawn as SVG laid out in rows of boxes, since the kit has no block for a graph and a schema
 * of an example is a handful of tables; one of hundreds would want a layout of its own.
 */

import type { ReactNode } from 'react';
import type { TableDeclared } from './discovered.ts';

const boxWidth = 220;
const lineHeight = 20;
const headHeight = 28;
const gap = 48;
const perRow = 2;
/** The space under a box's last column, and from a line's top to its text's baseline. */
const boxFoot = 8;
const baseline = 15;

interface Placed {
  readonly table: TableDeclared;
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

const heightOf = ({ columns }: TableDeclared) => headHeight + columns.length * lineHeight + boxFoot;

/** Each table's box, in rows of `perRow`, a row as tall as its tallest. */
function placed(tables: readonly TableDeclared[]): readonly Placed[] {
  const boxes: Placed[] = [];
  let top = 0;
  for (let first = 0; first < tables.length; first += perRow) {
    const row = tables.slice(first, first + perRow);
    for (const [at, table] of row.entries()) {
      boxes.push({ table, x: at * (boxWidth + gap), y: top, height: heightOf(table) });
    }
    top += Math.max(...row.map(heightOf)) + gap;
  }
  return boxes;
}

interface Line {
  readonly key: string;
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
}

/** A line per reference to a table drawn, from the column's row to the head of the table it names. */
function linesOf(boxes: readonly Placed[]): readonly Line[] {
  return boxes.flatMap(({ table, x, y }) =>
    table.columns.flatMap((column, at) => {
      const target = boxes.find((box) => box.table.name === column.references?.table);
      if (target === undefined) {
        return [];
      }
      const toTheRight = target.x >= x;
      return [
        {
          key: `${table.name}.${column.name}`,
          from: {
            x: toTheRight ? x + boxWidth : x,
            y: y + headHeight + at * lineHeight + lineHeight / 2,
          },
          to: {
            x: toTheRight && target.x > x ? target.x : target.x + boxWidth,
            y: target.y + headHeight / 2,
          },
        },
      ];
    }),
  );
}

function Box({ table, x, y, height }: Placed): ReactNode {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect className="fill-card stroke-line" height={height} rx={8} width={boxWidth} />
      <text className="fill-ink font-semibold text-[13px]" x={12} y={19}>
        {table.name}
      </text>
      <line className="stroke-line" x1={0} x2={boxWidth} y1={headHeight} y2={headHeight} />
      {table.columns.map((column, at) => (
        <text
          className="fill-ink font-mono text-[12px]"
          key={column.name}
          x={12}
          y={headHeight + at * lineHeight + baseline}
        >
          {table.primaryKey.includes(column.name) ? '● ' : ''}
          {column.name}
          <tspan className="fill-mute">{`  ${column.type}${column.optional ? '?' : ''}`}</tspan>
        </text>
      ))}
    </g>
  );
}

/** The diagram of `tables`, scrolling sideways in its own box. */
export function SchemaDiagram({
  tables,
}: {
  readonly tables: readonly TableDeclared[];
}): ReactNode {
  const boxes = placed(tables);
  const width = Math.min(tables.length, perRow) * (boxWidth + gap) - gap;
  const height = Math.max(...boxes.map(({ y, height: own }) => y + own));
  return (
    <div className="overflow-x-auto">
      <svg
        aria-label={`The schema: ${tables.map(({ name }) => name).join(', ')}`}
        height={height + 2}
        role="img"
        viewBox={`-1 -1 ${width + 2} ${height + 2}`}
        width={width + 2}
      >
        {linesOf(boxes).map(({ key, from, to }) => (
          <path
            className="fill-none stroke-line3"
            d={`M ${from.x} ${from.y} C ${from.x + 24} ${from.y}, ${to.x - 24} ${to.y}, ${to.x} ${to.y}`}
            key={key}
          />
        ))}
        {boxes.map((box) => (
          <Box key={box.table.name} {...box} />
        ))}
      </svg>
    </div>
  );
}
