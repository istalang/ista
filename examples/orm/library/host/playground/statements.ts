/**
 * The statements a program ran, read from the calls the playground recorded of the library's `execute` (a panel's
 * `session.calls`): its SQL, parameters, how it failed where it did, who ran it and where. What it gave and how
 * long it took are the words its host half described it with (database.ts): a call's own times are the run's clock.
 * One reading for the panel's list and its tab's count (database-panel.tsx), so the two never differ.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { decoded, scoped, scopeOf } from '@istalang/ista/playground/kit';
import { isExecute } from './discovered.ts';
import { type DatabaseState, type Refusal, refusalWords } from './shown.ts';

type Session = PanelSession<DatabaseState>;
type Call = Session['calls'][number];

export interface Statement {
  readonly call: Call;
  readonly sql: string;
  /** Its parameters in words (`cellWords`), in their order. */
  readonly parameters: readonly string[];
  /** How it failed, where it did: the database's refusal, or the crash of its module. */
  readonly failure: string | undefined;
}

/**
 * A parameter as the page writes a value of no known type: a text quoted as JSON quotes one (the
 * kit's writer does the same, `writtenValue`), nothing as `none`, a list by its parts.
 */
function cellWords(cell: unknown): string {
  if (cell === null || cell === undefined) {
    return 'none';
  }
  if (Array.isArray(cell)) {
    return `[${cell.map(cellWords).join(', ')}]`;
  }
  return typeof cell === 'string' ? JSON.stringify(cell) : String(cell);
}

function failureOf({ outcome }: Call): string | undefined {
  if (outcome === undefined) {
    return;
  }
  if (outcome.kind === 'crash') {
    return outcome.message;
  }
  const result = decoded(outcome.json) as { readonly _type: string; readonly error?: Refusal };
  return result._type === 'Err' && result.error !== undefined
    ? refusalWords(result.error)
    : undefined;
}

function statementOf(call: Call): Statement {
  // session, text, parameters (running/externs.ista `execute`).
  const [, sql, parameters] = decoded(call.arguments) as [unknown, string, readonly unknown[]];
  return {
    call,
    sql,
    parameters: parameters.map(cellWords),
    failure: failureOf(call),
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
  return scoped(statementsOf(session), ({ call }) => call.by, scopeOf(session));
}
