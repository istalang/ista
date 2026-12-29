/**
 * The fixture's first panel: the mail sent, and a way to leave the next for the person. Written
 * with `createElement`, as the package it ships in builds no JSX; a plug-in's own is JSX.
 */

import { createElement, type ReactElement } from 'react';
import type { PanelReport, PanelSession } from '../../../page/panel-session.ts';
import { sameRan } from '../../../protocol/ran-by.ts';
import type { MailCommand, MailState } from './mail.ts';

/** The panel's tab: how many were sent, how many to another context than the selected one. */
export function report({ state, calls, selection }: PanelSession<MailState>): PanelReport {
  const elsewhere = calls.filter(({ by }) => selection !== undefined && !sameRan(by, selection));
  return {
    count: state?.sent.length ?? 0,
    elsewhere: elsewhere.length,
    attention: state?.holding ?? false,
  };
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
