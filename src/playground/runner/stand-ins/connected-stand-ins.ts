/**
 * The stand-ins of a runner (docs/arch/playground-plugins.md): each host module's playground
 * part read, connected to its base once, before the program starts, and what the person and the
 * program's contexts then say to its host half.
 *
 * - **What is wrong refuses every start:** a part that is no part, two of one id, a `connect`
 *   that threw. Each is worded here, where the stand-in is known by its host.
 * - **A base tells, the session does:** a start or a call into a context a host half asks for is
 *   told to the session, which makes it as it makes a page's, so there is one order of turns.
 */

import { encodeJson } from '../../../definition/formats/codec.ts';
import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import { Pending } from '../../../foundation/structures/collections/pending.ts';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import type { HostAddress, HostsTogether } from '../../../runtime/host/boundary/host-modules.ts';
import type { Answer } from '../../../runtime/instance-state.ts';
import type { StandInLoaded, Told } from '../../protocol/runner/runner-told.ts';
import { forPage } from '../told.ts';
import type { WatchedExterns } from '../watched-externs.ts';
import { latestOnly } from './heard-externs.ts';
import {
  type Base,
  type Hearing,
  holdRefusal,
  type PlaygroundPart,
  standInOf,
} from './stand-in.ts';

type CommandAnswer = Extract<Told, { kind: 'commanded' }>['answer'];

/** What a runner's stand-ins are made of. */
export interface StandInsGiven {
  readonly hosts: readonly HostAddress[];
  readonly playgrounds: HostsTogether['playgrounds'];
  readonly externs: WatchedExterns;
  readonly manifest: ProgramInterface;
  readonly tell: (told: Told) => void;
  /** What each host's stand-in hears, by host: read by whatever binds the hosts' externs. */
  readonly hearings: Map<string, Hearing>;
  /**
   * The folder the stand-in connected `place`th keeps files in, made when asked for; none where
   * there is no disk. By its place, an id being any text and no name of a folder.
   */
  readonly scratch: ((place: number) => string) | undefined;
}

export interface ConnectedStandIns {
  /** Each stand-in connected or refused, as the session lists them. */
  readonly listed: readonly StandInLoaded[];
  /** What refuses every start. */
  readonly refusals: readonly string[];
  /** Gives `command` to the stand-in `standIn`'s handler; what it gave, or threw. */
  readonly commanded: (standIn: string, command: unknown) => Promise<CommandAnswer>;
  /** A call into a context ended: given to the stand-in that made it, if one did. */
  readonly returned: (answer: Answer) => void;
}

/** The stand-ins among `playgrounds`, each connected. */
export function connectedStandIns(given: StandInsGiven): ConnectedStandIns {
  const { hosts, playgrounds } = given;
  const handlers = new Map<string, (command: unknown) => unknown>();
  const calls = new Pending<string, Answer>();
  const listed: StandInLoaded[] = [];
  const refusals: string[] = [];
  for (const { host, playground } of playgrounds) {
    const url = hosts.find((each) => each.host === host)?.url ?? '';
    const read = standInOf({ host, url }, playground);
    if ('problem' in read) {
      refusals.push(read.problem);
    } else if (listed.some(({ id }) => id === read.listed.id)) {
      refusals.push(`${host}: another stand-in is '${read.listed.id}' already.`);
    } else {
      listed.push(read.listed);
      try {
        const place = listed.length;
        read.part.connect?.(baseOf({ ...read.part, host, place }, given, handlers, calls));
      } catch (error) {
        refusals.push(`${host}: its connect threw: ${thrownMessage(error)}`);
      }
    }
  }
  return {
    listed,
    refusals,
    commanded: async (standIn, command) => {
      const handler = handlers.get(standIn);
      if (handler === undefined) {
        return { kind: 'threw', message: `${standIn} takes no commands.` };
      }
      try {
        return { kind: 'done', result: forPage(await handler(command)) };
      } catch (error) {
        return { kind: 'threw', message: thrownMessage(error) };
      }
    },
    returned: (answer) => calls.settle(answer.call, answer),
  };
}

/** What `connect` gives the stand-in `part`. */
function baseOf(
  { id: standIn, host, place }: PlaygroundPart & { readonly host: string; readonly place: number },
  { externs, manifest, tell, hearings, scratch }: StandInsGiven,
  handlers: Map<string, (command: unknown) => unknown>,
  calls: Pending<string, Answer>,
): Base {
  let asked = 0;
  const publish = (state: unknown) => tell({ kind: 'published', standIn, state: forPage(state) });
  return {
    publish,
    publishes: (read) => latestOnly(read, publish),
    hears: (hearing) => {
      hearings.set(host, hearing);
    },
    commands: (handler) => {
      handlers.set(standIn, handler);
    },
    needsPerson: (open) => tell({ kind: 'needsPerson', standIn, open }),
    describe: (call, words) => {
      const number = externs.numberOf(call);
      if (number !== undefined) {
        tell({ kind: 'described', call: number, words });
      }
    },
    hold: (call) => {
      const number = externs.numberOf(call);
      const refusal = holdRefusal(standIn, {
        isOpen: number !== undefined,
        waits: externs.waits(call),
      });
      if (number === undefined || refusal !== undefined) {
        throw new Error(refusal);
      }
      tell({ kind: 'held', call: number });
      return new Promise<never>(() => undefined);
    },
    app: {
      start: (function_, arguments_ = []) => {
        const passed = encodeJson(arguments_);
        const request = { kind: 'start', function: function_, arguments: passed } as const;
        tell({ kind: 'requested', standIn, request });
      },
      call: async (context, function_, arguments_ = []) => {
        asked += 1;
        const id = `${standIn}#${asked}`;
        const passed = encodeJson(arguments_);
        const request = {
          kind: 'call',
          id,
          context,
          function: function_,
          arguments: passed,
        } as const;
        const answer = await calls.answerTo(id, () =>
          tell({ kind: 'requested', standIn, request }),
        );
        if (answer.kind === 'returned') {
          return answer.value;
        }
        throw new Error(answer.kind === 'panicked' ? answer.message : 'The context ended first.');
      },
    },
    manifest,
    scratch: scratch && (() => scratch(place)),
  };
}
