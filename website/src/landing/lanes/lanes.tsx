/**
 * A run's lanes, drawn still. The playground's own timeline draws a live session's history and is
 * React with the playground's styles; a picture needs neither, so this draws the same marks from a
 * written `Run`. Row heights are the stylesheet's (lanes.css), which places what crosses rows.
 */

import type { Crossing, Run } from './run.ts';

const indentPerDepth = 14;

export function Lanes({ run }: { readonly run: Run }) {
  const at = (time: number) => `${(time / run.length) * 100}%`;
  const crossings = (way: 'out' | 'back', all: readonly Crossing[]) =>
    all.map(([caller, called, from, to]) => (
      <span
        key={`${way} ${called} ${from}`}
        class="crossing"
        data-way={way}
        style={{
          left: at(from),
          width: at(to - from),
          top: rowMiddle(caller),
          height: `calc(${called - caller} * var(--lane-height))`,
        }}
      />
    ));
  return (
    <div class="lanes" aria-hidden="true">
      <div class="lanes-grid">
        <div class="lane-names">
          {run.lanes.map(({ name, depth }, row) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a picture's lanes never move.
            <span key={row} style={{ paddingLeft: `${depth * indentPerDepth}px` }}>
              {name}
            </span>
          ))}
        </div>
        <div class="lanes-track">
          <div class="ruler">
            {run.ticks.map(([time, label]) => (
              <span key={label} style={{ left: at(time) }}>
                {label}
              </span>
            ))}
          </div>
          {run.lanes.map(({ segments, note }, row) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a picture's lanes never move.
            <div key={row} class="lane">
              {segments.map(([kind, from, to]) => (
                <span
                  key={`${kind} ${from}`}
                  class="segment"
                  data-kind={kind}
                  style={{ left: at(from), width: at(to - from) }}
                />
              ))}
              {note === undefined ? null : (
                <span class="lane-note" style={{ left: at(note[0]) }}>
                  {note[1]}
                </span>
              )}
            </div>
          ))}
          {crossings('out', run.calls)}
          {crossings('back', run.returns)}
          {run.lanes.flatMap(({ marks }, row) =>
            marks.map(([kind, time]) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: a picture's lanes never move.
                key={`${row} ${time}`}
                class="mark"
                data-kind={kind}
                data-past={run.now === undefined || time < run.now}
                style={{ left: at(time), top: rowMiddle(row) }}
              />
            )),
          )}
          {run.now !== undefined && (
            <>
              <span class="later" style={{ left: at(run.now) }} />
              <span class="playhead" style={{ left: at(run.now) }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const rowMiddle = (row: number) => `calc(var(--ruler-height) + ${row + 0.5} * var(--lane-height))`;
