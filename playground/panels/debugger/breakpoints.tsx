/**
 * The breakpoints in the debugger's Pause section (docs/arch/playground.md, Breakpoints): a switch
 * for them all, then each by its file and line, with a switch and a way to take it away. Said
 * under them once: what a run stopped at a line has done already.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Tick } from '../../kit/blocks/badge.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import { fileOf, lineWords } from '../../kit/words/sites.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';

const NONE = 'Press beside a line’s number in the code to have the run stop there.';
const RAN_ON =
  'Code runs whole up to its next await, so what follows a breakpoint there has already run, its calls made.';
const MISSED =
  'This run went longer without an await than is kept, so a breakpoint may have been passed.';
const REMOVE = '×';
/** Whether a statement begins on its line, where that is to be said. */
const NOTES = { some: '', none: 'no statement here' } as const;

const press =
  'grid cursor-pointer place-items-center rounded-md border-0 bg-transparent text-mute hover:bg-hover hover:text-ink small:min-h-11 small:min-w-11';

export function Breakpoints({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const { at, on } = now.breakpoints;
  const change = ({ module, line }: (typeof at)[number], to: 'switch' | 'toggle') =>
    tell(session, { kind: 'breakpoint', module, line, change: to });
  if (at.length === 0) {
    return <Row fit="wholeTitle" title={NONE} tone="mute" />;
  }
  return (
    <>
      <Row
        glyph={<Tick on={on} />}
        onPress={() => tell(session, { kind: 'breakpoints', on: !on })}
        title="At breakpoints"
        value="in every context"
      />
      <ul aria-label="Breakpoints" className="m-0 list-none p-0">
        {at.map((each) => {
          const words = lineWords(
            fileOf(each.module, session.build?.taken) ?? each.module,
            each.line,
          );
          return (
            <li
              className="flex min-h-7 items-center gap-2 pr-3 pl-[42px] text-[13px]"
              key={`${each.module}:${each.line}`}
            >
              <Button
                aria-label={`Stop at ${words}`}
                aria-pressed={each.on}
                className={`${press} size-6`}
                onPress={() => change(each, 'switch')}
              >
                <Tick on={each.on && on} />
              </Button>
              <Button
                className="min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left font-mono text-[12.5px] text-ice hover:underline small:min-h-11"
                onPress={() => session.openSource({ ...each, column: 1 })}
              >
                {words}
              </Button>
              <span className="min-w-0 flex-1 truncate text-mute">
                {NOTES[each.stands ? 'some' : 'none']}
              </span>
              <Button
                aria-label={`Remove the breakpoint at ${words}`}
                className={`${press} size-6`}
                onPress={() => change(each, 'toggle')}
              >
                {REMOVE}
              </Button>
            </li>
          );
        })}
      </ul>
      {now.missedHits ? <Row depth={1} fit="wholeTitle" title={MISSED} tone="you" /> : null}
      <Row depth={1} fit="wholeTitle" title={RAN_ON} tone="mute" />
    </>
  );
}
