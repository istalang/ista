/**
 * Start (docs/work/playground/design.md §4.1, §10): the functions of the program a person may
 * call, each with a form for its inputs. `main` is one of them wherever the program has one.
 *
 * - **The session decides whether it starts:** a refusal is said under the form, and says what
 *   refused it; nothing is started then.
 * - **Starting `main` while a run lives begins clean,** which the row says before it is pressed.
 */

import type { InterfaceStart, ProgramInterface } from '@istalang/ista/interface';
import { encodeJson } from '@istalang/ista/json';
import type { ReactNode } from 'react';
import { Button } from '../../kit/blocks/button.tsx';
import { Fold } from '../../kit/blocks/fold.tsx';
import { Actions, Blocks, Card, Empty, PanelHead, Text } from '../../kit/blocks/layout.tsx';
import { type Draft, emptyDraft, filled, type Problems } from '../../kit/form/draft.ts';
import { ValueFields } from '../../kit/form/value-fields.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { typeWords } from '../../kit/schema/type-words.ts';
import { functionName } from '../../kit/words/names.ts';
import type { BaseSession } from '../shared/base-session.ts';
import { isEnded, mainRuns } from '../shared/run-words.ts';
import { refusalWords } from './start-words.ts';

interface Typing {
  readonly drafts: Readonly<Record<string, Draft>>;
  readonly tried: boolean;
  readonly refused: string | undefined;
}

const fresh: Typing = { drafts: {}, tried: false, refused: undefined };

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
  const { viewed } = session;
  // The program reads its inputs: its types as read.
  const types = viewed.build?.taken?.interface.types.read ?? {};
  const [typing, setTyping] = usePageState<Typing>(`start:${start.key}`, fresh);
  const read = start.parameters.map(({ name, schema }) => {
    const typed = { schema, types };
    return { name, typed, ...filled(typing.drafts[name] ?? emptyDraft(typed), typed) };
  });
  const hasProblems = read.some(({ problems }) => problems.size > 0);
  const running = isMain && mainRuns(viewed);
  const none = running
    ? 'It is already running. Running it again begins clean.'
    : 'It takes no inputs.';
  const noProblems: Problems = new Map();

  const begin = () => {
    if (hasProblems) {
      setTyping({ ...typing, tried: true });
      return;
    }
    session
      .send({
        kind: 'start',
        function: start.key,
        arguments: encodeJson(read.map(({ value }) => value)),
      })
      .then((answer) => {
        setTyping({
          ...typing,
          tried: false,
          refused: answer.kind === 'refused' ? answer.why : undefined,
        });
      })
      .catch((error: unknown) => setTyping({ ...typing, refused: String(error) }));
  };

  return (
    <div className="flex flex-col gap-3 px-[13px] pt-1 pb-[13px]">
      {start.parameters.length === 0 ? <Text muted={true}>{none}</Text> : null}
      {read.map(({ name, typed, problems }) => (
        <ValueFields
          draft={typing.drafts[name] ?? emptyDraft(typed)}
          key={name}
          label={name}
          onChange={(draft) =>
            setTyping({
              ...typing,
              drafts: { ...typing.drafts, [name]: draft },
              refused: undefined,
            })
          }
          path=""
          problems={typing.tried ? problems : noProblems}
          typed={typed}
        />
      ))}
      {typing.refused === undefined ? null : (
        <div className="text-[13px] text-err" role="alert">
          {typing.refused}
        </div>
      )}
      <Actions>
        <Button isDisabled={refusalWords(session) !== undefined} onPress={begin} tone="primary">
          {isMain ? 'Run main' : `Start ${functionName(start.key)}`}
        </Button>
      </Actions>
    </div>
  );
}

export function Start({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const build = viewed.build?.taken;
  const [open, setOpen] = usePageState<string | undefined>('start:open', build?.main);
  const top =
    refusalWords(session) ?? (isEnded(viewed) ? 'The next start begins clean.' : undefined);
  return (
    <>
      <PanelHead about="The functions of this program you may call." title="Start" />
      <div className="min-h-0 flex-1 overflow-auto">
        <Blocks>
          {top === undefined ? null : <Text muted={true}>{top}</Text>}
          {build === undefined ? (
            <Empty
              title="Waiting for a build that works"
              why="This panel fills in when the build is ready."
            />
          ) : (
            <Card>
              {build.interface.starts.map((start) => (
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
        </Blocks>
      </div>
    </>
  );
}
