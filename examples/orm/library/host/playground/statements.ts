/**
 * The statements a program ran, read from the calls the playground recorded of the library's `execute` (a panel's
 * `session.calls`): its SQL, parameters, how it failed where it did, who ran it and where. What it gave and how
 * long it took are the words its host half described it with (database.ts): a call's own times are the run's clock.
 * One reading for the panel's list and its tab's count (database-panel.tsx), so the two never differ.
 */

import type { PanelSession } from '@istalang/ista/playground';
import {
  decoded,
  isSuccess,
  type ResultValue,
  scoped,
  untyped,
  writtenValue,
} from '@istalang/ista/playground/kit';
import type { DbError } from '../database.ts';
import { isExecute } from './discovered.ts';
import { type DatabaseState, dbErrorWords } from './shown.ts';

type Session = PanelSession<DatabaseState>;
type Call = Session['calls'][number];

export interface Statement {
  readonly call: Call;
  readonly sql: string;
  /** Its parameters as the page writes a value of no known type, in their order. */
  readonly parameters: readonly string[];
  /** How it failed, where it did: the database's refusal, or the crash of its module. */
  readonly failure: string | undefined;
}

/** How `call` failed, in words, where it did. */
function failureWords({ outcome }: Call): string | undefined {
  if (outcome === undefined) {
    return;
  }
  if (outcome.kind === 'crash') {
    return outcome.message;
  }
  const executed = decoded(outcome.json) as ResultValue<unknown, DbError>;
  return isSuccess(executed) ? undefined : dbErrorWords(executed.error);
}

function statementOf(call: Call): Statement {
  // session, text, parameters (running/externs.ista `execute`).
  const [, sql, parameters] = decoded(call.arguments) as [unknown, string, readonly unknown[]];
  return {
    call,
    sql,
    parameters: parameters.map((parameter) => writtenValue(parameter, untyped)),
    failure: failureWords(call),
  };
}

/** The statements run so far, in the order run. */
const statementsOf = ({ calls }: Pick<Session, 'calls'>): readonly Statement[] =>
  calls.filter(({ key }) => isExecute(key)).map(statementOf);

/** The statements the selection covers, in the order run, and how many it leaves out. */
export function statementsShown(session: Pick<Session, 'calls' | 'selection' | 'contexts'>): {
  readonly inside: readonly Statement[];
  readonly elsewhere: number;
} {
  return scoped(session, statementsOf(session), ({ call }) => call.by);
}
