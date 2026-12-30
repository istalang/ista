/**
 * The statements a program ran, read from the calls the playground recorded of the library's `execute` (design.md
 * §4.2 `session.calls`): its SQL, parameters, how it failed where it did, who ran it and where. What it gave and how
 * long it took are the words its host half described it with (database.ts): a call's own times are the run's clock.
 * One reading for the panel's list and its tab's count (database-panel.tsx), so the two never differ.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { decoded, scoped, scopeOf } from '@istalang/ista/playground/kit';
import type { DatabaseState } from './shown.ts';

type Session = PanelSession<DatabaseState>;
type Call = Session['calls'][number];

export interface Statement {
  readonly call: Call;
  readonly sql: string;
  /** Its parameters as SQL writes values, in their order. */
  readonly parameters: readonly string[];
  /** How it failed, where it did: the database's refusal, or the crash of its module. */
  readonly failure: string | undefined;
}

const isExecute = ({ key }: Call) => key.includes('/running/externs.execute(');

function cellWords(cell: unknown): string {
  if (typeof cell === 'string') {
    return `'${cell.replaceAll("'", "''")}'`;
  }
  return String(cell);
}

interface DbError {
  readonly _type: string;
  readonly message?: string;
  readonly kind?: string;
  readonly name?: string;
}

function refusalWords({ _type, message, kind, name }: DbError): string {
  const more =
    message ?? [kind, name].filter((part) => part !== undefined && part !== '').join(' ');
  return more === '' ? _type : `${_type}: ${more}`;
}

function failureOf({ outcome }: Call): string | undefined {
  if (outcome === undefined) {
    return;
  }
  if (outcome.kind === 'crash') {
    return outcome.message;
  }
  const result = decoded(outcome.json) as { readonly _type: string; readonly error?: DbError };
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
export const statementsOf = ({ calls }: Pick<Session, 'calls'>): readonly Statement[] =>
  calls.filter(isExecute).map(statementOf);

/** A session's starts and contexts by name, as the kit's words and scope read them. */
export function ranOf({ starts, contexts }: Pick<Session, 'starts' | 'contexts'>) {
  return {
    starts: new Map(starts.map((start) => [start.name, start])),
    contexts: new Map(contexts.map((context) => [context.name, context])),
  };
}

/** The statements the selection covers, in the order run, and how many it leaves out. */
export function statementsShown(session: Pick<Session, 'calls' | 'selection' | 'contexts'>): {
  readonly inside: readonly Statement[];
  readonly elsewhere: number;
} {
  const scope = scopeOf({
    selection: session.selection,
    contexts: ranOf({ starts: [], contexts: session.contexts }).contexts,
  });
  return scoped(statementsOf(session), ({ call }) => call.by, scope);
}
