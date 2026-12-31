/**
 * The statements view of the Database panel (database-panel.tsx): each statement the program ran, newest first, with
 * when it ran, what it gave and how long it took, its parameters, how it failed, where it was run and by whom.
 *
 * - **A parameter is written beside the placeholder the statement names it by,** as the dialect writes one (`?1`,
 *   `$1`), so a value is found in the SQL above it.
 * - **Only a failure and a statement still running are badged:** what one gave is its line, said of every one.
 * - **On the kit's list and its call item,** as every list of calls is: a statement leads to its line and its
 *   context, and is marked where the panel was opened at it, as a call does in Calls.
 */

import type { PanelSession } from '@istalang/ista/playground';
import {
  Badge,
  CallItem,
  Card,
  dayAndTime,
  List,
  ScopedList,
  things,
  yearOf,
} from '@istalang/ista/playground/kit';
import type { ReactNode } from 'react';
import type { DatabaseState } from './shown.ts';
import { type Statement, statementsShown } from './statements.ts';

type Session = PanelSession<DatabaseState>;

const FAILED = 'Failed';
const RUNNING = 'Running';

/** What a numbered placeholder begins with, by the dialect. */
const placeholderOf = (dialect: DatabaseState['dialect'] | undefined): string =>
  dialect === 'Postgres' ? '$' : '?';

function badgeOf({ call, failure }: Statement): ReactNode {
  if (failure !== undefined) {
    return <Badge tone="fail">{FAILED}</Badge>;
  }
  return call.answered === undefined ? <Badge tone="wait">{RUNNING}</Badge> : undefined;
}

function StatementRow({
  session,
  statement,
}: {
  readonly session: Session;
  readonly statement: Statement;
}): ReactNode {
  const { call, sql, parameters, failure } = statement;
  const placeholder = placeholderOf(session.state?.dialect);
  const ran = dayAndTime(call.asked, yearOf(call.asked));
  // What its host half described it with: what it gave and how long it took, of a refusal too (database.ts).
  const gave = call.words?.result;
  return (
    <CallItem
      badge={badgeOf(statement)}
      call={call}
      code={
        parameters.length === 0
          ? undefined
          : parameters.map((value, at) => `${placeholder}${at + 1} = ${value}`).join(', ')
      }
      problem={failure}
      session={session}
      sub={gave === undefined ? ran : `${ran}. ${gave}`}
      title={sql}
    />
  );
}

export function Statements({ session }: { readonly session: Session }): ReactNode {
  return (
    <ScopedList
      empty={{
        title: 'No statements yet',
        why:
          session.selection === undefined
            ? 'Each statement the program runs appears here with its parameters, how long it took and where it was run.'
            : 'The selected context ran none.',
      }}
      left={(count) => things(count, 'statement')}
      list={statementsShown(session)}
      session={session}
    >
      {(inside) => (
        <Card>
          <List>
            {inside.toReversed().map((statement) => (
              <StatementRow key={statement.call.call} session={session} statement={statement} />
            ))}
          </List>
        </Card>
      )}
    </ScopedList>
  );
}
