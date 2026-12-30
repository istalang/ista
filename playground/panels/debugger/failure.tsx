/**
 * Why a start or a context failed (the canvas, StateCrashed): what it said, then each function
 * the failure passed through, innermost first, a line of the person's code as a link to it.
 *
 * A frame of code the build lists no file for (the std, a library's own) is named and leads
 * nowhere: the page has no source of it to show.
 */

import type { Standing, TraceLine } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { SiteLink } from '../../kit/blocks/links.tsx';
import { functionName } from '../../kit/words/function-name.ts';
import { fileOf } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { failureWords } from './failure-words.ts';

function Line({
  session,
  line,
}: {
  readonly session: BaseSession;
  readonly line: TraceLine;
}): ReactNode {
  if (line.kind === 'text') {
    return <li className="wrap-anywhere text-mute">{line.text}</li>;
  }
  const { site } = line;
  const isShown = fileOf(site.module, session.viewed.build?.taken) !== undefined;
  return (
    <li className="flex flex-wrap items-baseline gap-x-3">
      <span className={isShown ? 'text-ink' : 'text-mute'}>{functionName(site.function)}</span>
      {isShown ? (
        <SiteLink session={session} site={site} />
      ) : (
        <span className="text-mute">{site.module}</span>
      )}
    </li>
  );
}

export function Failure({
  session,
  error,
}: {
  readonly session: BaseSession;
  readonly error: NonNullable<Standing['error']>;
}): ReactNode {
  return (
    <div className="flex flex-col gap-1.5 px-3 py-2 font-mono text-[12.5px]">
      <div className="wrap-anywhere whitespace-pre-wrap text-ink">
        {failureWords(error.message, session.manifest)}
      </div>
      <ol aria-label="Where it failed" className="m-0 flex list-none flex-col gap-1 p-0">
        {error.trace.map((line, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a trace's lines have no identity but their place.
          <Line key={at} line={line} session={session} />
        ))}
      </ol>
    </div>
  );
}
