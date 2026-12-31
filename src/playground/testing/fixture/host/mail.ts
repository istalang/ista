/**
 * The fixture plug-in: a mail service kept in memory, as a host module with a playground part
 * (docs/arch/playground-plugins.md). Its three surfaces are in this one file, as a small
 * stand-in's are: the service (`outbox`), the external calls over it (the default export), which
 * are all a run without a playground uses, and the playground part (`playground`).
 *
 * The state is the module's own, so a runner that loads the module anew starts it clean.
 */

import { successOf } from '../../../../foundation/language/well-known/variants.ts';
import type { HostCall } from '../../../../runtime/host/boundary/host-natives.ts';
import type { Base, PlaygroundPart } from '../../../runner/stand-ins/stand-in.ts';

export interface Mail {
  readonly to: string;
  readonly body: string;
}

/** What the fixture publishes: the mail sent, and whether the next is left for the person. */
export interface MailState {
  readonly sent: readonly Mail[];
  readonly holding: boolean;
}

/** What a panel asks of the fixture. */
export type MailCommand =
  | { readonly kind: 'hold'; readonly next: boolean }
  | { readonly kind: 'clear' };

const outbox: Mail[] = [];
let isHolding = false;
let base: Base | undefined;

const publish = () => base?.publish({ sent: [...outbox], holding: isHolding } satisfies MailState);

function commanded(command: MailCommand): number {
  if (command.kind === 'hold') {
    isHolding = command.next;
    base?.needsPerson(isHolding);
  } else if (command.kind === 'clear') {
    outbox.length = 0;
  } else {
    throw new Error(`The mail takes no '${String((command as { kind?: unknown }).kind)}'.`);
  }
  publish();
  return outbox.length;
}

const sendKey = '/pkg/main.send(String, String)';

export default {
  [sendKey]: (to: string, body: string, call: HostCall) => {
    if (base !== undefined && isHolding) {
      return base.hold(call);
    }
    outbox.push({ to, body });
    publish();
    return Promise.resolve(successOf({ id: BigInt(outbox.length) }));
  },
  '/pkg/main.sent()': () => BigInt(outbox.length),
};

export const playground: PlaygroundPart = {
  id: 'mail',
  summary: 'Outgoing mail, kept in memory',
  connect: (given) => {
    base = given;
    given.commands((command) => commanded(command as MailCommand));
    // Every call of the module's is a mail or a count of them: each reads by whom it is for.
    given.hears({
      asked: ({ key, arguments: [to], call }) => {
        if (key === sendKey) {
          given.describe(call, { title: `Mail to ${String(to)}` });
        }
      },
    });
    publish();
  },
  panels: [
    {
      id: 'outbox',
      title: 'Outbox',
      place: { at: 'side', icon: 'mail' },
      page: './outbox-panel.ts',
    },
    {
      id: 'held',
      title: 'Held mail',
      place: { at: 'side', under: 'outbox' },
      page: './held-panel.ts',
    },
  ],
};
