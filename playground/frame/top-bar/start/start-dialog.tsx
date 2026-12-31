/**
 * The dialog of a function to start (the canvas, Run menu): its name with its inputs as it
 * declares them, a field of each, Cancel and Start. The one form of the page (kit/form) asks for
 * them, so what is typed is checked, marked and kept as an answer's is.
 *
 * - **It is open while a function is asked for** (starts.ts): the list asks, and the top button
 *   for a `main` with inputs. A function the build in use no longer has is forgotten, not hidden:
 *   a later build that has it again opens nothing unasked.
 * - **Start can be pressed while the arrow would open** (top-action.ts, `startsAnother`): the
 *   page moves on under an open dialog, and one rule says what may start, for both.
 * - **The session decides whether it starts:** a refusal is said in the form and the dialog
 *   stays; a start shuts it, and what began is what the page looks at next.
 * - **What was typed is there the next time,** by the function's key: shutting drops nothing.
 * - **Drawn inside the frame** (view/page/frame-portal.ts), over all of it: a page of anyone's
 *   keeps the rest of itself.
 *
 * Rejected: the Start panel this replaces, a side panel of sections, one per function. Starting
 * is the top button's, and a panel of its own said so twice.
 */

import type { InterfaceStart, JsonValue, ProgramInterface } from '@istalang/ista/interface';
import { refusalOf, resultOf } from '@istalang/ista/playground';
import { type ReactNode, useEffect } from 'react';
import { Button as AriaButton, Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../../kit/blocks/button.tsx';
import { ActionIcon } from '../../../kit/blocks/icon.tsx';
import { Form } from '../../../kit/form/form.tsx';
import { usePageState } from '../../../kit/page-state.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { startsAnother, topAction } from '../top-action.ts';
import { signature, startAsked, startAskedKey } from './starts.ts';

const START = 'Start';
const CANCEL = 'Cancel';
const CLOSE = 'Close';
const NO_PARAMETERS = 'No parameters';

const scrim = 'absolute inset-0 z-20 bg-[oklch(0.1_0.01_250/0.6)]';
const card =
  'absolute top-[150px] left-1/2 max-h-[calc(100%-166px)] w-[min(420px,calc(100%-24px))] -translate-x-1/2 overflow-y-auto rounded-xl border border-line2 bg-pane shadow-[0_24px_70px_oklch(0.08_0.01_250/0.7)] outline-none small:top-4 small:max-h-[calc(100%-32px)]';

function Asked({
  session,
  start,
  types,
  onShut,
}: {
  readonly session: BaseSession;
  readonly start: InterfaceStart;
  /** The program reads its inputs: its types as read. */
  readonly types: ProgramInterface['types']['read'];
  readonly onShut: () => void;
}): ReactNode {
  const begin = async (values: readonly JsonValue[]) => {
    const answer = await session.start(start.key, values);
    const refused = refusalOf(answer);
    if (refused === undefined) {
      const began = resultOf(answer);
      if (began !== undefined) {
        // What the person began is what they look at next (the canvas, RunDialog).
        session.select(began.ran);
      }
      onShut();
    }
    return refused;
  };
  return (
    <Dialog aria-label={`${START} ${start.name}`} className="outline-none">
      <header className="flex h-[46px] items-center border-line border-b pr-2.5 pl-[18px] font-mono text-[13.5px]">
        <span className="flex-none text-ink">{start.name}</span>
        <span className="min-w-0 flex-1 truncate text-mute">{signature(start, types)}</span>
        <AriaButton
          aria-label={CLOSE}
          className="grid size-8 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent text-mute hover:bg-raise hover:text-ink small:size-11"
          onPress={onShut}
        >
          <ActionIcon name="close" />
        </AriaButton>
      </header>
      <div className="px-[18px] py-4">
        <Form
          actions="end"
          empty={NO_PARAMETERS}
          fields={start.parameters.map(({ name, schema }) => ({ name, typed: { schema, types } }))}
          isDisabled={!startsAnother(topAction(session.now))}
          name={`start:${start.key}`}
          onSubmit={begin}
          submit={START}
        >
          <Button onPress={onShut} tone="ghost">
            {CANCEL}
          </Button>
        </Form>
      </div>
    </Dialog>
  );
}

export function StartDialog({ session }: { readonly session: BaseSession }): ReactNode {
  const [asked, setAsked] = usePageState<string | undefined>(startAskedKey, undefined);
  const { placed, portal } = useFramePortal();
  const build = session.build?.taken;
  const start = build === undefined ? undefined : startAsked(build, asked);
  const shut = () => setAsked(undefined);
  const isGone = asked !== undefined && build !== undefined && start === undefined;
  useEffect(() => {
    if (isGone) {
      setAsked(undefined);
    }
  });
  return (
    <span ref={placed}>
      {start === undefined || portal === undefined ? null : (
        <ModalOverlay
          className={scrim}
          isDismissable={true}
          isOpen={true}
          onOpenChange={(isOpen) => (isOpen ? undefined : shut())}
          {...portal}
        >
          <Modal className={card}>
            <Asked
              onShut={shut}
              session={session}
              start={start}
              types={(build as NonNullable<typeof build>).interface.types.read}
            />
          </Modal>
        </ModalOverlay>
      )}
    </span>
  );
}
