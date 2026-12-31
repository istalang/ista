/**
 * What a session asks of its runner; what the runner tells is runner-told.ts, whose banner states
 * the protocol's rules. A turn of the program is numbered and applied one at a time; a stand-in's
 * command and a ping take none. Types alone.
 */

import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import type { HostAddress } from '../../../runtime/host/boundary/host-modules.ts';
import type { StepsKept } from '../../record/stream-steps.ts';
import type { TimerNamed } from '../awaited.ts';
import type { JsonText } from '../values/json-text.ts';
import type { Outcome } from './runner-told.ts';

/** A turn of the program, numbered by the session as it sends it. */
export type Turn =
  /**
   * The built module's text, the externs its interface declares, and each host module's address.
   * Answered by `loaded`; nothing else is applied before it.
   */
  | {
      readonly kind: 'load';
      readonly program: string;
      readonly interface: ProgramInterface;
      readonly hosts: readonly HostAddress[];
      readonly now: number;
      /**
       * How many steps of each stream of the statement record the session keeps: what the runner
       * keeps too, to tell a stream as it stands where its runs outran it (runner/told-record.ts).
       */
      readonly stepsKept: StepsKept;
    }
  /** Start `function` as the live run `name`. */
  | {
      readonly kind: 'start';
      readonly name: string;
      readonly function: string;
      readonly arguments: JsonText;
    }
  /**
   * Call `function` into the running context `context`, or into one the call makes, where it
   * says `makes`; its end is told as `returned`.
   */
  | {
      readonly kind: 'call';
      readonly id: string;
      readonly context: string;
      readonly function: string;
      readonly arguments: JsonText;
      readonly makes?: true;
    }
  /** The only way an answer reaches the program, a module's or a person's. */
  | { readonly kind: 'settle'; readonly call: number; readonly outcome: Outcome }
  /** Let one run's timers due by `at` through, the clock at `now`. */
  | { readonly kind: 'fire'; readonly timer: TimerNamed; readonly now: number }
  /** Move the clock. */
  | { readonly kind: 'time'; readonly now: number }
  /** Keep the contexts running while no live code of the program's does, served by the live run `name`. */
  | { readonly kind: 'serve'; readonly name: string };

export type Ask =
  | ({ readonly n: number } & Turn)
  /** A panel's command to its stand-in; answered by `commanded`. */
  | {
      readonly kind: 'command';
      readonly id: number;
      readonly standIn: string;
      readonly command: unknown;
    }
  /** Answered `pong` at once. */
  | { readonly kind: 'ping' };
