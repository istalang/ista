/**
 * The timeline's tracks drawn (timeline-model.ts): a row per start and context, its bar over the
 * stretches it lived through, its marks on them, and a line where the page looks: the present,
 * or a place in what already ran. It scrolls in its own box, the names of the tracks and the
 * times of the columns staying in sight, and follows the line and the track selected.
 *
 * The line is moved by its handle, on the ruler of times (ruler.tsx).
 *
 * A mark is a button named by what it is: a round one a save, an open square an await that
 * saved nothing, a filled square how it ended, a diamond a timer to come, a filled amber diamond
 * what is held.
 */

import { type RunEnd, streamOf } from '@istalang/ista/playground';
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from 'react-aria-components';
import { Glyph } from '../../kit/blocks/badge.tsx';
import { NOT_SAVED, standingState, standingWords } from '../../view/ran.ts';
import { Sized } from '../layout/sized.tsx';
import { columnWidth, edge } from './columns.ts';
import { Ruler } from './ruler.tsx';
import type { useSeek } from './seek.ts';
import type { LineAt, Mark, MarkPress, Timeline, Track } from './timeline-model.ts';

const indent = 14;
const rowHeight = 26;
/** How far inside the box the line is kept, in pixels. */
const inSight = 48;

/** Where a column begins, and where its middle is, from the left of the tracks. */
const leftOf = (column: number) => edge + column * columnWidth;
const middleOf = (column: number) => leftOf(column) + columnWidth / 2;
/** Where the present is: the left of the first column still to come. */
const presentOf = (now: number) => leftOf(now);
const isSaid = (step: number | undefined) => step !== undefined;
/** Where the line stands: at the present, or `along` its column towards the column's mark. */
const lineLeft = ({ column, along, stream }: LineAt) =>
  stream === undefined ? presentOf(column) : leftOf(column) + (along * columnWidth) / 2;

const marks: Readonly<Record<Mark['kind'], string>> = {
  save: 'size-[11px] rounded-full bg-ice',
  await: 'size-[11px] rounded-xs border-2 border-ice bg-bg',
  returned: 'size-[11px] rounded-xs bg-ok',
  failed: 'size-[11px] rounded-xs bg-err',
  ended: 'size-[11px] rounded-xs bg-line3',
  due: 'size-2.5 rotate-45 rounded-[1px] border-2 border-ice bg-bg',
  held: 'size-2.5 rotate-45 rounded-[1px] bg-amber',
};

/** The marks that keep their colour outside the selection: how a thing ended, and what is held. */
const loud: ReadonlySet<Mark['kind']> = new Set(['held', 'failed']);

/** A mark outside the selection: hollow looking back, where only the context stood in is told. */
const outside = (isReplay: boolean): string =>
  isReplay ? 'border-2 border-line3! bg-bg!' : 'border-line3! bg-line3';

const head =
  'sticky left-0 z-2 flex w-(--head) min-w-0 flex-none items-center gap-2 border-0 border-line border-r bg-pane pr-2.5 pl-3.5 text-left text-[13px] small:gap-1.5 small:pr-1.5 small:pl-2';

const WHAT_RAN = 'What ran';

/** Where a track ran: from what set it going to where it stopped, or on to the present. */
function Ran({
  columns,
  inScope,
}: {
  readonly columns: readonly number[];
  readonly inScope: boolean;
}): ReactNode {
  return columns.map((column) => (
    <span
      className={`absolute top-[11px] h-[3px] rounded-full ${inScope ? 'bg-ice' : 'bg-line3'}`}
      data-ran={column}
      key={column}
      style={{ left: leftOf(column), width: columnWidth / 2 }}
    />
  ));
}

function TrackRow({
  track,
  now,
  end,
  looked,
  isReplay,
  onSelect,
  onPress,
}: {
  readonly track: Track;
  readonly now: number;
  /** How the run ended, if it has. */
  readonly end: RunEnd | undefined;
  /** Where the place looked at is on this track; none where it is on another, or the present. */
  readonly looked: number | undefined;
  readonly isReplay: boolean;
  readonly onSelect: () => void;
  readonly onPress: (press: MarkPress) => void;
}): ReactNode {
  const { node, inScope, isSelected } = track;
  const state = standingState(node.standing, end !== undefined);
  const from = track.from < now ? leftOf(track.from) : presentOf(now) - edge;
  const to = track.to < now ? middleOf(track.to) : presentOf(now);
  const hasComing = track.marks.some(({ column }) => column >= now);
  const comingWidth = hasComing ? middleOf(track.comingTo) - presentOf(now) : 0;
  const lit = isSelected ? 'bg-ice-t' : '';
  // A start commits nothing, so it has no bar of saves: a line.
  const bar = node.isStart
    ? `top-3 h-0 border-t ${inScope ? 'border-ice-l' : 'border-line3'}`
    : `top-2 h-[9px] rounded-[3px] ${inScope ? 'bg-ice-t shadow-[inset_0_0_0_1px_var(--color-ice-l)]' : 'bg-raise shadow-[inset_0_0_0_1px_var(--color-line2)]'}`;
  return (
    <div className="flex" data-selected={isSelected} style={{ height: rowHeight }}>
      <Button
        // Its state is a glyph to the eye alone: the name says it.
        aria-label={`${node.words}${node.isStart ? `, ${NOT_SAVED}` : ''}, ${standingWords(node.standing, end)}`}
        aria-pressed={isSelected}
        className={`${head} cursor-pointer hover:bg-card ${inScope ? 'text-ink' : 'text-mute'} ${isSelected ? 'bg-[color-mix(in_oklab,var(--color-ice)_14%,var(--color-pane))]' : ''}`}
        onPress={onSelect}
      >
        <span className="flex-none" style={{ width: node.depth * indent }} />
        <Glyph square={node.isStart} state={state} />
        <span className="truncate">{node.words}</span>
        {node.isStart ? (
          <span className="ml-auto whitespace-nowrap text-mute text-xs small:hidden">
            {NOT_SAVED}
          </span>
        ) : null}
      </Button>
      <div className={`relative min-w-0 flex-1 border-line border-b ${lit}`}>
        <span className={`absolute ${bar}`} style={{ left: from, width: Math.max(2, to - from) }} />
        <Ran columns={track.ran} inScope={inScope} />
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
            <i className={`${marks[kind]} ${inScope || loud.has(kind) ? '' : outside(isReplay)}`} />
          </Button>
        ))}
        {looked === undefined ? null : (
          <i
            aria-hidden="true"
            className="-ml-[6px] pointer-events-none absolute top-[6px] z-2 size-3 rounded-full border-2 border-bg bg-ink"
            data-looked=""
            style={{ left: looked }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Keeps the line and the track selected in sight of `box`, as either moves or it is resized: a run of many
 * contexts is wider and taller than the box, and where the page looks is what is read.
 */
function useFollowing(
  box: RefObject<HTMLDivElement | null>,
  line: number,
  selectedRow: number,
): void {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const scrolled = box.current;
    if (scrolled === null) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(scrolled.clientWidth));
    observer.observe(scrolled);
    return () => observer.disconnect();
  }, [box]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a box made narrower may have left the line out of sight.
  useEffect(() => {
    const scrolled = box.current;
    if (scrolled === null) {
      return;
    }
    const headWidth = scrolled.querySelector('[data-head]')?.clientWidth ?? 0;
    const sight = Math.max(0, scrolled.clientWidth - headWidth);
    if (line < scrolled.scrollLeft + inSight || line > scrolled.scrollLeft + sight - inSight) {
      scrolled.scrollLeft = Math.max(0, line - sight / 2);
    }
  }, [box, line, width]);
  useEffect(() => {
    const scrolled = box.current;
    if (scrolled === null || selectedRow < 0) {
      return;
    }
    const top = selectedRow * rowHeight;
    const sight = scrolled.clientHeight - rowHeight;
    if (top < scrolled.scrollTop || top + rowHeight > scrolled.scrollTop + sight) {
      scrolled.scrollTop = Math.max(0, top - sight / 2);
    }
  }, [box, selectedRow]);
}

/** The box the tracks scroll in: as high as it is made, but on a phone, and never most of the page. */
const boxShape = 'max-h-[55vh] overflow-auto small:h-[132px]!';

export function Tracks({
  timeline,
  none,
  end,
  onSelect,
  onPress,
  seek,
}: {
  readonly timeline: Timeline;
  /** What to say with no track to draw. */
  readonly none: string;
  /** How the run ended, if it has. */
  readonly end: RunEnd | undefined;
  readonly onSelect: (track: Track) => void;
  readonly seek: ReturnType<typeof useSeek>;
  readonly onPress: (press: MarkPress) => void;
}): ReactNode {
  const { labels, tracks, now, line } = timeline;
  const width = edge * 2 + Math.max(1, labels.length) * columnWidth;
  const at = lineLeft(line);
  const box = useRef<HTMLDivElement>(null);
  useFollowing(
    box,
    at,
    tracks.findIndex(({ isSelected }) => isSelected),
  );
  return (
    <Sized className={boxShape} part="timeline" ref={box} unset="h-[158px]">
      {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form. */}
      <div
        aria-label={WHAT_RAN}
        className="relative min-w-full [--head:268px] mid:[--head:230px] small:[--head:184px]"
        role="group"
        style={
          {
            width: `calc(var(--head) + ${width}px)`,
            '--column': `${columnWidth}px`,
          } as CSSProperties
        }
      >
        <div className="sticky top-0 z-3 flex h-6 border-line border-b bg-pane">
          <div className={head} data-head="" />
          <Ruler at={at} seek={seek} timeline={timeline}>
            {labels.map((label, column) => (
              <span
                className="absolute top-1 w-(--column) overflow-hidden whitespace-nowrap text-center text-mute text-xs leading-4"
                // biome-ignore lint/suspicious/noArrayIndexKey: a column is its place.
                key={column}
                style={{ left: leftOf(column) }}
              >
                {label}
              </span>
            ))}
          </Ruler>
        </div>
        {tracks.length === 0 ? (
          <div className="flex" style={{ height: rowHeight }}>
            <div className={`${head} text-mute`}>{none}</div>
          </div>
        ) : null}
        {tracks.map((track) => (
          <TrackRow
            end={end}
            isReplay={line.stream !== undefined}
            key={streamOf(track.node.ran)}
            looked={line.stream === streamOf(track.node.ran) ? at : undefined}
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
            data-line={line.stream === undefined ? 'present' : 'position'}
            data-place={line.place && [line.place.moment, line.place.step].filter(isSaid).join(':')}
            style={{ left: at }}
          />
        )}
      </div>
    </Sized>
  );
}
