/**
 * Start (playground/README.md, Page rules): the functions of the program a person may
 * call, its own alone (`ownStarts`), each with a form for its inputs. `main` is one of them
 * wherever the program has one.
 *
 * - **The session decides whether it starts:** a refusal is said under the form, and says what
 *   refused it; nothing is started then.
 * - **Starting `main` while a run lives begins clean,** which the row says before it is pressed.
 */

import type { InterfaceStart, JsonValue, ProgramInterface } from '@istalang/ista/interface';
import { ownStarts } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Fold } from '../../kit/blocks/fold.tsx';
import { Card, Empty, Panel, Text } from '../../kit/blocks/layout.tsx';
import { Form } from '../../kit/form/form.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { typeWords } from '../../kit/schema/type-words.ts';
import { functionName } from '../../kit/words/function-name.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { BEGINS_CLEAN, isEnded, mainRuns } from '../../view/run.ts';
import { refusalWords } from '../../view/start-refusal.ts';

/** A start's inputs as it declares them: `(req: Leave, days: Int)`. */
function signature(
  { parameters }: InterfaceStart,
  types: ProgramInterface['types']['read'],
): string {
  const each = parameters.map(({ name, schema }) => `${name}: ${typeWords({ schema, types })}`);
  return `(${each.join(', ')})`;
}

function StartForm({
  session,
  start,
  isMain,
}: {
  readonly session: BaseSession;
  readonly start: InterfaceStart;
  readonly isMain: boolean;
}): ReactNode {
  const { now: viewed } = session;
  // The program reads its inputs: its types as read.
  const types = session.manifest?.types.read ?? {};
  const begin = async (values: readonly JsonValue[]) => {
    const answer = await session.start(start.key, values);
    if (answer.kind === 'done') {
      // What the person began is what they look at next (the canvas, PanelStart).
      session.select(answer.result.ran);
    }
    return answer.kind === 'refused' ? answer.why : undefined;
  };
  return (
    <div className="px-[13px] pt-1 pb-[13px]">
      <Form
        empty={
          isMain && mainRuns(viewed)
            ? 'It is already running. Running it again begins clean.'
            : 'It takes no inputs.'
        }
        fields={start.parameters.map(({ name, schema }) => ({ name, typed: { schema, types } }))}
        isDisabled={refusalWords(viewed) !== undefined}
        name={`start:${start.key}`}
        onSubmit={begin}
        submit={isMain ? 'Run main' : `Start ${functionName(start.key)}`}
      />
    </div>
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
  const { now: viewed } = session;
  const build = viewed.build?.taken;
  const [open, setOpen] = usePageState<string | undefined>('start:open', build?.main);
  const top = refusalWords(viewed) ?? (isEnded(viewed) ? BEGINS_CLEAN : undefined);
  return (
    <Panel about="The functions of this program you may call." title="Start">
      {top === undefined ? null : <Text muted={true}>{top}</Text>}
      {build === undefined ? (
        <Empty
          title="Waiting for a build that works"
          why="This panel fills in when the build is ready."
        />
      ) : (
        <Card>
          {mainFirst(ownStarts(build.interface), build.main).map((start) => (
            <Fold
              detail={signature(start, build.interface.types.read)}
              isOpen={open === start.key}
              key={start.key}
              onToggle={() => setOpen(open === start.key ? undefined : start.key)}
              title={functionName(start.key)}
            >
              <StartForm isMain={start.key === build.main} session={session} start={start} />
            </Fold>
          ))}
        </Card>
      )}
    </Panel>
  );
}
