/**
 * A page's view over a script, for a component test: the test tells the events a session would,
 * so each state of a page is forced from nothing, and reads back the commands the page sent.
 *
 * A transport, never a view of its own making: what is rendered reads the events through the
 * package's one projection, as a page does.
 */

import {
  type Answered,
  type CommandKind,
  type CommandOf,
  type EventBody,
  type Hello,
  protocolVersion,
  resultOf,
  type SessionEvent,
  type SessionLost,
  type SourceSpan,
  type Transport,
  type View,
  viewOf,
} from '@istalang/ista/playground';
import { placesFixture, stepsFixture, variablesFixture } from '@istalang/ista/playground/testing';
import { act } from '@testing-library/react';

type Command = { readonly [Kind in CommandKind]: CommandOf<Kind> }[CommandKind];

/** What a command is answered with: a result, or a refusal's why. */
export type ScriptedAnswer = { readonly result: unknown } | { readonly refused: string };

export interface Scripted {
  readonly view: View;
  /** The transport itself, for a page that makes its own view of it: it then hears in `view`'s place. */
  readonly transport: Transport;
  /** Tells `events` as the session's next ones. */
  readonly tell: (...events: readonly EventBody[]) => void;
  /** Starts the stream over as another session's: `ista` was restarted. */
  readonly restart: () => void;
  /** Loses the session, out of reach unless said why: nothing is heard of it until `resume`. */
  readonly lose: (why?: SessionLost) => void;
  /** Reaches the same session again, going on from where it was lost. */
  readonly resume: () => void;
  /** How often the page asked to reach the session now. */
  readonly retries: () => number;
  /** The commands sent, in order. */
  readonly sent: readonly Command[];
  /** Reads a file as a page reading the project's files does: by the `source` command. */
  readonly read: (
    file: string,
  ) => Promise<{ readonly text: string; readonly spans: readonly SourceSpan[] }>;
  /** The commands of `kind` sent, in order. */
  readonly sentOf: <Kind extends CommandKind>(kind: Kind) => readonly CommandOf<Kind>[];
}

/** The source the scripted session reads of any file: enough lines for the record fixtures' sites. */
const scriptedSource = Array.from({ length: 24 }, (_, at) => `line ${at + 1}`).join('\n');

/** What a kind is always answered with here; the steps asked for, of the record fixture's. */
const results: { readonly [Kind in CommandKind]?: (command: CommandOf<Kind>) => unknown } = {
  source: () => ({ text: scriptedSource, spans: [] }),
  steps: ({ from, to }) => ({
    ...stepsFixture,
    steps: stepsFixture.steps.filter(({ step }) => step >= from && step <= to),
  }),
  variables: () => variablesFixture,
  places: ({ after }) => ({ stretches: after < 0 ? placesFixture : [] }),
};

const givenFor = <Kind extends CommandKind>(command: CommandOf<Kind>): unknown =>
  (results[command.kind] as ((asked: CommandOf<Kind>) => unknown) | undefined)?.(command);

/**
 * A view over a script; `answered` gives what a command is answered with, where it is not what
 * the kind is always answered with here (a file's text, the record fixtures, else nothing).
 */
export function scripted(
  answered: (command: Command) => ScriptedAnswer | undefined = () => undefined,
): Scripted {
  const sent: Command[] = [];
  let heard: ((event: Hello | SessionEvent) => void) | undefined;
  let told = 0;
  let loseNow: ((why: SessionLost) => void) | undefined;
  let retries = 0;
  let sessions = 0;
  const hello = () =>
    heard?.({
      kind: 'hello',
      protocol: protocolVersion,
      session: `session-${sessions}`,
      resumed: false,
    });
  const transport: Transport = {
    send: <Kind extends CommandKind>(command: CommandOf<Kind>) => {
      sent.push(command as Command);
      const answer = answered(command as Command) ?? { result: givenFor(command) };
      const whole =
        'refused' in answer
          ? { kind: 'refused', why: answer.refused }
          : { kind: 'done', result: answer.result };
      // A script answers every kind alike, so the kind's own answer is only claimed here.
      return Promise.resolve(whole as Answered<Kind>);
    },
    events: (_after, listener, lost) => {
      heard = listener;
      loseNow = lost;
      hello();
    },
    retry: () => {
      retries += 1;
    },
    close: () => {
      heard = undefined;
    },
  };
  const view = viewOf(transport);
  return {
    view,
    transport,
    sent,
    read: async (file) => {
      const source = resultOf(await view.send({ kind: 'source', file }));
      return source ?? { text: '', spans: [] };
    },
    sentOf: <Kind extends CommandKind>(kind: Kind) =>
      sent.filter((command): command is Command & CommandOf<Kind> => command.kind === kind),
    tell: (...events) =>
      act(() => {
        for (const event of events) {
          told += 1;
          heard?.({ id: String(told), ...event });
        }
      }),
    restart: () =>
      act(() => {
        sessions += 1;
        hello();
      }),
    lose: (why = 'unreachable') => act(() => loseNow?.(why)),
    resume: () =>
      act(() =>
        heard?.({
          kind: 'hello',
          protocol: protocolVersion,
          session: `session-${sessions}`,
          resumed: true,
        }),
      ),
    retries: () => retries,
  };
}
