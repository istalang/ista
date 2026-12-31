/**
 * The fixture's second panel: its calls left for the person, each opening the built-in panel that
 * answers one, at that call. One plug-in so lists several panels.
 */

import { createElement, type ReactElement } from 'react';
import type { PanelReport, PanelSession } from '../../../page/panels/panel-session.ts';
import { reportOf, scoped } from '../../../page/panels/scope.ts';
import type { MailState } from './mail.ts';

const leftToPerson = ({ calls }: PanelSession<MailState>) =>
  calls.filter(({ state, toAnswer }) => state === 'open' && toAnswer);

export function report(session: PanelSession<MailState>): PanelReport {
  const held = scoped(session, leftToPerson(session), ({ by }) => by);
  return reportOf(held, held.inside.length > 0);
}

export default function Held({
  session,
}: {
  readonly session: PanelSession<MailState>;
}): ReactElement {
  return createElement(
    'ul',
    { className: 'p-3' },
    leftToPerson(session).map(({ call, words, key }) =>
      createElement(
        'li',
        { key: call },
        createElement(
          'button',
          { type: 'button', className: 'underline', onClick: () => session.open('answers', call) },
          words?.title ?? key,
        ),
      ),
    ),
  );
}
