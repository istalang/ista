/**
 * The timeline's tracks drawn (model/timeline-model.ts): a row per start and context, and under a
 * context a lane for its jobs, each with its bar over the stretches it lived through, its marks
 * on them, and a line where the page looks: the present, or a place in what already ran. It scrolls in its own box, the names of the tracks and the
 * times of the columns staying in sight, and follows the line and the track selected.
 *
 * The line is moved by its handle, on the ruler of times (ruler.tsx). A lane is tied to the row
 * whose code started it by a dotted line over the rows (links.tsx).
 *
 * A mark is a button named by what it is: a round one a save, an open square an await that
 * saved nothing, a filled square how it ended, a diamond a timer to come, a filled amber diamond
 * what is held.
 */

import type { RunEnd } from '@istalang/ista/playground';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { Glyph } from '../../../kit/blocks/badge.tsx';
import { runsWhole } from '../../../kit/words/names.ts';
import { NOT_SAVED, standingState, standingWords } from '../../../view/ran.ts';
import { useWidth } from '../../layout/use-width.ts';
import { type Column, type Layout, labelWidth } from '../model/columns.ts';
import type { Mark, MarkPress, Track } from '../model/rows.ts';
import type { Timeline } from '../model/timeline-model.ts';
import type { Seek } from '../seek.ts';
import { inSight, sightOf, useDragging } from './dragging.ts';
import { GAP, gapsIn, linksDrawn } from './link-paths.ts';
import { Links } from './links.tsx';
import { Ruler } from './ruler.tsx';

const indent = 14;
const rowHeight = 26;
/** A row's middle, from its top: where its line and its marks are. */
const middle = 12.5;

const isSaid = (step: number | undefined) => step !== undefined;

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
const DELEGATED_AT = 'Delegated at';

/**
 * What a row's name says where the pointer rests: the call it runs whole, which its name may have
 * cut, and of a job the line that delegated it; none for a start, whose name is all of it.
 */
function nameTitle({ standing, delegatedAt }: Track['node']): string | undefined {
  const whole = standing.kind === 'start' ? undefined : runsWhole(standing);
  const at = delegatedAt === undefined ? undefined : `${DELEGATED_AT} ${delegatedAt}`;
  return whole === undefined || at === undefined ? (whole ?? at) : `${whole}. ${at}`;
}

/** Where a track ran: from what set it going to where it stopped, or on to the present. */
function Ran({
  ran,
  columns,
  inScope,
}: {
  readonly ran: Track['ran'];
  readonly columns: readonly Column[];
  readonly inScope: boolean;
}): ReactNode {
  return ran.map(({ from, to }) => (
    <span
      className={`absolute top-[11px] h-[3px] rounded-full ${inScope ? 'bg-ice' : 'bg-line3'}`}
      data-ran={from}
      key={from}
      style={{
        left: columns[from]?.left,
        width: (columns[to]?.mark ?? 0) - (columns[from]?.left ?? 0),
      }}
    />
  ));
}

/** What `track` lived through, a piece each time: a bar of saves, or of live code, which commits nothing, a line. */
function Lived({
  track: { node, inScope, lived },
  now,
  layout: { columns, present },
}: {
  readonly track: Track;
  readonly now: number;
  readonly layout: Pick<Layout, 'columns' | 'present'>;
}): ReactNode {
  const bar = node.isLive
    ? `top-3 h-0 border-t ${inScope ? 'border-ice-l' : 'border-line3'}`
    : `top-2 h-[9px] rounded-[3px] ${inScope ? 'bg-ice-t shadow-[inset_0_0_0_1px_var(--color-ice-l)]' : 'bg-raise shadow-[inset_0_0_0_1px_var(--color-line2)]'}`;
  return lived.map(({ from, to }) => {
    const left = columns[from]?.left ?? present;
    const right = to < now ? (columns[to]?.mark ?? present) : present;
    return (
      <span
        className={`absolute ${bar}`}
        key={from}
        style={{ left, width: Math.max(2, right - left) }}
      />
    );
  });
}

function TrackRow({
  track,
  now,
  layout: { columns, present },
  end,
  looked,
  gaps,
  isReplay,
  onSelect,
  onPress,
}: {
  readonly track: Track;
  /** Where a line of another row goes over this one, which is left open there (links.tsx). */
  readonly gaps: readonly number[];
  readonly now: number;
  readonly layout: Layout;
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
  const markOf = (column: number) => columns[column]?.mark ?? present;
  const hasComing = track.marks.some(({ column }) => column >= now);
  const comingWidth = hasComing ? markOf(track.comingTo) - present : 0;
  const lit = isSelected ? 'bg-ice-t' : '';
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
        <Glyph square={node.isLive} state={state} />
        <span className="truncate" title={nameTitle(node)}>
          {node.words}
        </span>
        {node.isStart ? (
          <span className="ml-auto whitespace-nowrap text-mute text-xs small:hidden">
            {NOT_SAVED}
          </span>
        ) : null}
      </Button>
      <div className={`relative min-w-0 flex-1 border-line border-b ${lit}`}>
        <Lived layout={{ columns, present }} now={now} track={track} />
        <Ran columns={columns} inScope={inScope} ran={track.ran} />
        {gaps.map((left) => (
          <i
            aria-hidden="true"
            className="absolute top-[5px] h-[15px] bg-bg"
            data-gap=""
            key={left}
            style={{ left: left - GAP / 2, width: GAP }}
          >
            <i className={`absolute inset-0 ${lit}`} />
          </i>
        ))}
        <span
          className="absolute top-3 border-line3 border-t border-dashed"
          style={{ left: present, width: comingWidth }}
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
            style={{ left: markOf(column) }}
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
  held: RefObject<unknown>,
  line: number,
  selectedRow: number,
): void {
  const width = useWidth(box);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a box made narrower may have left the line out of sight.
  useEffect(() => {
    const scrolled = box.current;
    // Under a drag the box is scrolled by it alone.
    if (scrolled === null || held.current !== null) {
      return;
    }
    const { left, right } = sightOf(scrolled);
    const sight = Math.max(0, right - left);
    if (line < scrolled.scrollLeft + inSight || line > scrolled.scrollLeft + sight - inSight) {
      scrolled.scrollLeft = Math.max(0, line - sight / 2);
    }
  }, [box, held, line, width]);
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

/** The box the tracks scroll in: as high as it is made, but on a phone. */
const boxShape = 'min-h-0 flex-1 overflow-auto';

export function Tracks({
  timeline,
  none,
  end,
  onSelect,
  onPress,
  seek,
  said,
}: {
  readonly timeline: Timeline;
  /** The line the page stands on, in words. */
  readonly said: string;
  /** What to say with no track to draw. */
  readonly none: string;
  /** How the run ended, if it has. */
  readonly end: RunEnd | undefined;
  readonly onSelect: (track: Track) => void;
  readonly seek: Seek;
  readonly onPress: (press: MarkPress) => void;
}): ReactNode {
  const { ruler, tracks, links, now, line, layout } = timeline;
  const lines = linksDrawn(links, { layout, rowHeight, middle });
  const { left: at } = line;
  const box = useRef<HTMLDivElement>(null);
  const dragging = useDragging(box, seek);
  useFollowing(
    box,
    dragging.held,
    at,
    tracks.findIndex(({ isSelected }) => isSelected),
  );
  return (
    <div className={boxShape} ref={box}>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form. */}
      <div
        aria-label={WHAT_RAN}
        className="relative min-w-full [--head:268px] mid:[--head:230px] small:[--head:184px]"
        role="group"
        style={{ width: `calc(var(--head) + ${layout.width}px)` }}
      >
        <div className="sticky top-0 z-3 flex h-6 border-line border-b bg-pane">
          <div className={head} data-head="" />
          <Ruler dragging={dragging} said={said} seek={seek} timeline={timeline}>
            {ruler.map(({ column, left, words }) => (
              <span
                className="absolute top-1 overflow-hidden whitespace-nowrap text-center text-mute text-xs leading-4"
                key={column}
                style={{ left, width: labelWidth }}
              >
                {words}
              </span>
            ))}
          </Ruler>
        </div>
        {tracks.length === 0 ? (
          <div className="flex" style={{ height: rowHeight }}>
            <div className={`${head} text-mute`}>{none}</div>
          </div>
        ) : null}
        {tracks.map((track, row) => (
          <TrackRow
            end={end}
            gaps={gapsIn(lines, row)}
            isReplay={line.stream !== undefined}
            key={track.node.key}
            layout={layout}
            looked={line.stream === track.node.key ? at : undefined}
            now={now}
            onPress={onPress}
            onSelect={() => onSelect(track)}
            track={track}
          />
        ))}
        <Links drawn={lines} height={tracks.length * rowHeight} width={layout.width} />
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
    </div>
  );
}
