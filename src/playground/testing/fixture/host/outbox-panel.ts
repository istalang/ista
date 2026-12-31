/**
 * The fixture's first panel: the mail sent, and a way to leave the next for the person. Written
 * with `createElement`, as the package it ships in builds no JSX; a plug-in's own is JSX.
 */

import { createElement, type ReactElement } from 'react';
import type { PanelReport, PanelSession } from '../../../page/panels/panel-session.ts';
import { scoped } from '../../../page/panels/scope.ts';
import type { MailCommand, MailState } from './mail.ts';

/** The panel's tab: how many were sent, how many to another context than the selected one. */
export function report(session: PanelSession<MailState>): PanelReport {
  const { state, calls } = session;
  // The mail sent is counted whole, as the list shows it; what the selection leaves out is its calls'.
  const { elsewhere } = scoped(session, calls, ({ by }) => by);
  return { count: state?.sent.length ?? 0, elsewhere, attention: state?.holding ?? false };
}

export default function Outbox({
  session,
}: {
  readonly session: PanelSession<MailState>;
}): ReactElement {
  const { sent = [], holding = false } = session.state ?? {};
  const hold: MailCommand = { kind: 'hold', next: !holding };
  return createElement(
    'section',
    { className: 'flex flex-col gap-2 p-3' },
    createElement(
      'button',
      { type: 'button', className: 'self-start underline', onClick: () => session.send(hold) },
      holding ? 'Send by itself' : 'Leave the next to me',
    ),
    createElement(
      'ul',
      null,
      sent.map(({ to, body }, index) =>
        createElement('li', { key: `${index} ${to}` }, `${to}: ${body}`),
      ),
    ),
  );
}
