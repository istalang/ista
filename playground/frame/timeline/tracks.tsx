/**
 * The timeline's tracks drawn (timeline-model.ts): a row per start and context, its bar over the
 * events it lived through, its marks on them, and a line at the present. It scrolls in its own
 * box, the names of the tracks and the times of the columns staying in sight.
 *
 * A mark is a button named by what it is: a round one a save, an open square where it waits, a
 * diamond a timer to come, a filled amber diamond what is held.
 */

import { streamOf } from '@istalang/ista/playground';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Glyph } from '../../kit/blocks/badge.tsx';
import { NOT_SAVED, standingState } from '../../view/ran.ts';
import type { Mark, MarkPress, Timeline, Track } from './timeline-model.ts';

const columnWidth = 84;
const edge = 12;
const indent = 14;

/** Where a column's middle is, from the left of the tracks. */
const middleOf = (column: number) => edge + column * columnWidth + columnWidth / 2;
/** Where the present is: the left of the first column still to come. */
const presentOf = (now: number) => edge + now * columnWidth;

const marks: Readonly<Record<Mark['kind'], string>> = {
  save: 'size-[11px] rounded-full bg-ice',
  wait: 'size-[11px] rounded-xs border-2 border-ice bg-bg',
  due: 'size-2.5 rotate-45 rounded-[1px] border-2 border-ice bg-bg',
  held: 'size-2.5 rotate-45 rounded-[1px] bg-amber',
};

const head =
  'sticky left-0 z-2 flex w-(--head) min-w-0 flex-none items-center gap-2 border-0 border-line border-r bg-pane pr-2.5 pl-3.5 text-left text-[13px] small:gap-1.5 small:pr-1.5 small:pl-2';

const NOTHING = 'Nothing has run yet';

function TrackRow({
  track,
  now,
  ended,
  onSelect,
  onPress,
}: {
  readonly track: Track;
  readonly now: number;
  readonly ended: boolean;
  readonly onSelect: () => void;
  readonly onPress: (press: MarkPress) => void;
}): ReactNode {
  const { node, inScope, isSelected } = track;
  const from = track.from < now ? middleOf(track.from) : presentOf(now) - edge;
  const to = track.to < now ? middleOf(track.to) : presentOf(now);
  const hasComing = track.marks.some(({ column }) => column >= now);
  const comingWidth = hasComing ? middleOf(track.comingTo) - presentOf(now) : 0;
  // A start commits nothing, so it has no bar of saves: a line.
  const bar = node.isStart
    ? `top-3 h-0 border-t ${inScope ? 'border-ice-l' : 'border-line3'}`
    : `top-2 h-[9px] rounded-[3px] ${inScope ? 'bg-ice-t shadow-[inset_0_0_0_1px_var(--color-ice-l)]' : 'bg-raise shadow-[inset_0_0_0_1px_var(--color-line2)]'}`;
  return (
    <div className="flex h-[26px]">
      <Button
        aria-pressed={isSelected}
        className={`${head} cursor-pointer hover:bg-card ${inScope ? 'text-ink' : 'text-mute'} ${isSelected ? 'bg-[color-mix(in_oklab,var(--color-ice)_14%,var(--color-pane))]' : ''}`}
        onPress={onSelect}
      >
        <span className="flex-none" style={{ width: node.depth * indent }} />
        <Glyph square={node.isStart} state={standingState(node.standing, ended)} />
        <span className="truncate">{node.words}</span>
        {node.isStart ? (
          <span className="ml-auto whitespace-nowrap text-mute text-xs small:hidden">
            {NOT_SAVED}
          </span>
        ) : null}
      </Button>
      <div
        className={`relative min-w-0 flex-1 border-line border-b ${isSelected ? 'bg-ice-t' : ''}`}
      >
        <span className={`absolute ${bar}`} style={{ left: from, width: Math.max(2, to - from) }} />
        <span
          className="absolute top-3 border-line3 border-t border-dashed"
          style={{ left: presentOf(now), width: comingWidth }}
        />
        {track.marks.map(({ column, kind, words, press }) => (
          <Button
            aria-label={words}
            className="-ml-3 absolute top-px grid h-[23px] w-6 cursor-pointer place-items-center border-0 bg-transparent p-0 disabled:cursor-default"
            isDisabled={press === undefined}
            key={`${kind}:${column}`}
            onPress={() => {
              if (press !== undefined) {
                onPress(press);
              }
            }}
            style={{ left: middleOf(column) }}
          >
            <i
              className={`${marks[kind]} ${inScope || kind === 'held' ? '' : 'border-line3! bg-line3'}`}
            />
          </Button>
        ))}
      </div>
    </div>
  );
}

export function Tracks({
  timeline,
  ended,
  onSelect,
  onPress,
}: {
  readonly timeline: Timeline;
  readonly ended: boolean;
  readonly onSelect: (track: Track) => void;
  readonly onPress: (press: MarkPress) => void;
}): ReactNode {
  const { labels, tracks, now } = timeline;
  const width = edge * 2 + Math.max(1, labels.length) * columnWidth;
  return (
    <div className="h-[158px] overflow-auto small:h-[132px]">
      <div
        className="relative min-w-full [--head:268px] mid:[--head:230px] small:[--head:184px]"
        style={
          {
            width: `calc(var(--head) + ${width}px)`,
            '--column': `${columnWidth}px`,
          } as CSSProperties
        }
      >
        <div className="sticky top-0 z-3 flex h-6 border-line border-b bg-pane">
          <div className={head} />
          <div className="relative min-w-0 flex-1">
            {labels.map((label, column) => (
              <span
                className="absolute top-1 w-(--column) whitespace-nowrap text-center text-mute text-xs leading-4"
                // biome-ignore lint/suspicious/noArrayIndexKey: a column is its place.
                key={column}
                style={{ left: edge + column * columnWidth }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
        {tracks.length === 0 ? (
          <div className="flex h-[26px]">
            <div className={`${head} text-mute`}>{NOTHING}</div>
          </div>
        ) : null}
        {tracks.map((track) => (
          <TrackRow
            ended={ended}
            key={streamOf(track.node.ran)}
            now={now}
            onPress={onPress}
            onSelect={() => onSelect(track)}
            track={track}
          />
        ))}
        {tracks.length === 0 ? null : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-6 bottom-0 z-1 -ml-px w-0.5 translate-x-(--head) bg-ink"
            style={{ left: presentOf(now) }}
          />
        )}
      </div>
    </div>
  );
}
