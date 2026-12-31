/**
 * Start (playground/README.md, Page rules): the functions of the program a person may
 * call, its own alone (`ownStarts`), each a section with a form for its inputs. `main` is one of
 * them wherever the program has one, and the first.
 *
 * - **One section is open at first: the first function that is not `main`,** which the header
 *   already runs (the drawing, NextLeft); `main` where the program has no other.
 * - **The session decides whether it starts:** a refusal is said under the form, and says what
 *   refused it; nothing is started then.
 * - **Starting `main` while a run lives begins clean,** which the row says before it is pressed.
 */

import type { InterfaceStart, JsonValue, ProgramInterface } from '@istalang/ista/interface';
import { ownStarts, refusalOf, resultOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Inset, Section } from '../../kit/blocks/fold/fold.tsx';
import { Aside, Panel, Text } from '../../kit/blocks/layout.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import { Form } from '../../kit/form/form.tsx';
import { typeWords } from '../../kit/schema/type-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { NO_BUILD_WORKED, noBuildWords } from '../../view/build/build.ts';
import { BEGINS_CLEAN, isEnded } from '../../view/run.ts';
import { startRefusal } from '../../view/start-refusal.ts';
import { mainRuns } from './main-run.ts';

/** A start's inputs as it declares them: `(req: Leave, days: Int)`. */
function signature(
  { parameters }: InterfaceStart,
  types: ProgramInterface['types']['read'],
): string {
  const each = parameters.map(({ name, schema }) => `${name}: ${typeWords({ schema, types })}`);
  return `(${each.join(', ')})`;
}

const RUNS = 'It is already running. Running it again begins clean.';

function StartForm({
  session,
  start,
  isMain,
}: {
  readonly session: BaseSession;
  readonly start: InterfaceStart;
  readonly isMain: boolean;
}): ReactNode {
  const { now } = session;
  // The program reads its inputs: its types as read.
  const types = session.manifest?.types.read ?? {};
  const begin = async (values: readonly JsonValue[]) => {
    const answer = await session.start(start.key, values);
    const began = resultOf(answer);
    if (began !== undefined) {
      // What the person began is what they look at next (the canvas, PanelStart).
      session.select(began.ran);
    }
    return refusalOf(answer);
  };
  return (
    <Inset>
      <Form
        {...(isMain && mainRuns(now) ? { empty: RUNS } : {})}
        fields={start.parameters.map(({ name, schema }) => ({ name, typed: { schema, types } }))}
        isDisabled={startRefusal(now) !== undefined}
        name={`start:${start.key}`}
        onSubmit={begin}
        submit={`Start ${start.name}`}
      />
    </Inset>
  );
}

/** `starts` with the program's `main` first, where it has one: what a person runs first. */
const mainFirst = <Start extends { readonly key: string }>(
  starts: readonly Start[],
  main: string | undefined,
): readonly Start[] => [
  ...starts.filter(({ key }) => key === main),
  ...starts.filter(({ key }) => key !== main),
];

export function Start({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const build = session.build?.taken;
  const top = startRefusal(now)?.until ?? (isEnded(now) ? BEGINS_CLEAN : undefined);
  const starts = build === undefined ? [] : mainFirst(ownStarts(build.interface), build.main);
  const open = starts.find(({ key }) => key !== build?.main) ?? starts[0];
  return (
    <Panel of="sections" title="Start">
      {top === undefined ? null : (
        <Aside>
          <Text muted={true}>{top}</Text>
        </Aside>
      )}
      {build === undefined ? (
        <Row title={noBuildWords(session.build) ?? NO_BUILD_WORKED} tone="mute" />
      ) : (
        starts.map((start) => (
          <Section
            detail={signature(start, build.interface.types.read)}
            key={start.key}
            name={`start:${start.key}`}
            startsFolded={start !== open}
            title={start.name}
          >
            <StartForm isMain={start.key === build.main} session={session} start={start} />
          </Section>
        ))
      )}
    </Panel>
  );
}
