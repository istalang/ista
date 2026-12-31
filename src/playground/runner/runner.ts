/**
 * The runner (docs/arch/playground.md): a program, its host modules and their host
 * halves, and the runtime, behind a channel to its session. The same in a worker thread and in a
 * web worker: it reaches no Node built-in and no page, and is the one thing a stop kills.
 *
 * - **One paced run** (runtime/host/entries/paced-run.ts) holds every start and context call, in
 *   one world, and the runner admits what happens next: one turn the session asked, each only once
 *   nothing is ready. With no turn asked it says so (`quiet`) and waits.
 * - **The clock is the session's** (held-clock.ts): the time is what its last turn
 *   said, and nothing fires by itself.
 * - **Loaded once.** A runner serves one build: a clean start is a new runner, which loads each
 *   host module anew, so a stand-in keeps its state in its module and starts clean.
 * - **Refused, not thrown:** a module that doesn't fit, a `connect` that throws and a synchronous
 *   extern nobody implements are told with `loaded`, and no run is made. Whatever else fails is the
 *   runner's own failure (`failed`), after which it does nothing.
 * - **Its runs' statement record is told with the rest** (told-record.ts), a build of a playground's
 *   always recording.
 * - **Serving** (`serve`) goes on until the next start: live code of the program's then holds a
 *   runtime open itself, and with both a failed call would fail the serving run in its place.
 * - **What stand-ins tell while they connect is kept** until the session heard which there are
 *   (`loaded`), so what one publishes in its `connect` is of a stand-in the session knows.
 * - The module is loaded from its text through a `data:` address, which a thread and a worker
 *   both import. Rejected: a `blob:` address, which a worker thread can't import.
 */

import type { BareProgram } from '../../codegen/build/built-module.ts';
import { decodeJson } from '../../definition/formats/codec.ts';
import { entryPath } from '../../definition/run/entry-paths.ts';
import { embeddedTables } from '../../definition/run/run-tables.ts';
import { isOfLibrary } from '../../foundation/language/names/code-owner.ts';
import { textModuleAddress } from '../../foundation/language/names/module-addresses.ts';
import { thrownMessage } from '../../foundation/structures/thrown.ts';
import { hostProblemWords, hostsTogether } from '../../runtime/host/boundary/host-modules.ts';
import { type ModuleImport, platformImport } from '../../runtime/host/boundary/module-import.ts';
import type { PacedRun } from '../../runtime/host/entries/paced-run.ts';
import type { Answer } from '../../runtime/instance-state.ts';
import { type LiveCode, paceLive } from '../../runtime/program.ts';
import { freshSeed } from '../../runtime/random-draws.ts';
import { isRefusal, Refusal } from '../../runtime/refusal.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { type InputChecks, inputChecksOf } from '../build/input-check.ts';
import type { Channel } from '../protocol/runner/runner-channel.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Ask, Turn } from '../protocol/runner/runner-turns.ts';
import { timeTold } from '../protocol/values/time-told.ts';
import { heldClock } from './held-clock.ts';
import { type ConnectedStandIns, connectedStandIns } from './stand-ins/connected-stand-ins.ts';
import { heardExterns } from './stand-ins/heard-externs.ts';
import type { Hearing } from './stand-ins/stand-in.ts';
import { callEnd, contextState, jobNamed, logTold, ranBy, startEnd, timerFired } from './told.ts';
import { type ToldRecord, toldRecord } from './told-record.ts';
import { type WatchedExterns, watchedExterns } from './watched-externs.ts';

type Load = Extract<Turn, { kind: 'load' }>;

/** A build loaded: its program, its externs watched, its stand-ins connected. */
interface Loaded {
  readonly program: BareProgram<LiveCode['code']>;
  readonly externs: WatchedExterns;
  readonly standIns: ConnectedStandIns;
  /** Whether a start is refused: for what `loaded` told. */
  readonly isRefused: boolean;
  /** Why arguments don't fit the start or the call into a context they are for, if they don't. */
  readonly unfit: InputChecks['arguments'];
}

/** Where a runner runs, as far as it differs by shell. */
interface Place {
  readonly imported: ModuleImport;
  /** The folder its `place`th stand-in keeps files in, made when asked for; none with no disk. */
  readonly scratch: ((place: number) => string) | undefined;
}

/**
 * Loads the build `ask` holds and its hosts, telling the session what it holds (`loaded`), and
 * after it what the stand-ins told as they connected.
 */
async function loadedBuild(
  ask: Load,
  { imported, scratch }: Place,
  send: (told: Told) => void,
): Promise<Loaded> {
  const { default: program } = (await imported(textModuleAddress(ask.program))) as {
    readonly default: BareProgram<LiveCode['code']>;
  };
  const {
    externs: given,
    implementers,
    playgrounds,
    problems,
  } = await hostsTogether(ask.hosts, ask.interface.packages, imported);
  const declared = ask.interface.externs.map(({ key, async: waits }) => ({ key, waits }));
  const hearings = new Map<string, Hearing>();
  const heard = heardExterns(given, (key) => hearings.get(implementers[key] ?? ''));
  const externs = watchedExterns(declared, heard, send);
  let connecting: Told[] | undefined = [];
  const standIns = connectedStandIns({
    hosts: ask.hosts,
    playgrounds,
    externs,
    manifest: ask.interface,
    hearings,
    scratch,
    tell: (each) => {
      if (connecting === undefined) {
        send(each);
      } else {
        connecting.push(each);
      }
    },
  });
  const refusals = [...problems.map(hostProblemWords), ...standIns.refusals];
  const unanswered = declared
    .filter(({ key, waits }) => !waits && given[key] === undefined)
    .map(({ key }) => key);
  send({ kind: 'loaded', standIns: standIns.listed, implementers, unanswered, refusals });
  const told = connecting;
  connecting = undefined;
  for (const each of told) {
    send(each);
  }
  const isRefused = refusals.length + unanswered.length > 0;
  return { program, externs, standIns, isRefused, unfit: inputChecksOf(ask.interface).arguments };
}

/** A runner's loop: what its session asked, applied one turn at a time as its run admits them. */
class RunnerLoop {
  readonly #send: (told: Told) => void;
  /** What tells with nothing told before it: the record's own telling. */
  readonly #told: (told: Told) => void;
  #record: ToldRecord | undefined;
  readonly #place: Place;
  readonly #turns: ({ readonly n: number } & Turn)[] = [];
  #wake: (() => void) | undefined;
  /** The number of the last turn applied. */
  #applied = 0;
  /** The time, as the session's last turn said. */
  readonly #clock = heldClock();
  #held: Loaded | undefined;
  #run: PacedRun | undefined;
  #stopServing: (() => void) | undefined;

  constructor(send: (told: Told) => void, place: Place) {
    // What the runs recorded is told before anything told after it (told-record.ts).
    this.#send = (told) => {
      this.#record?.flush();
      send(told);
    };
    this.#told = send;
    this.#place = place;
  }

  /** Takes what the session asked: a ping and a command at once, a turn in its order. */
  asked(ask: Ask): void {
    switch (ask.kind) {
      case 'ping':
        this.#send({ kind: 'pong' });
        return;
      case 'command':
        this.#commanded(ask.id, ask.standIn, ask.command);
        return;
      case 'load':
        this.#load(ask).catch((error: unknown) => {
          const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
          this.#send({ kind: 'failed', message });
        });
        return;
      default:
        this.#turns.push(ask);
        this.#wake?.();
    }
  }

  async #commanded(id: number, standIn: string, command: unknown): Promise<void> {
    const answer = await (this.#held?.standIns.commanded(standIn, command) ??
      Promise.resolve({ kind: 'threw', message: 'No build is loaded.' } as const));
    this.#send({ kind: 'commanded', id, answer });
  }

  async #load(ask: { readonly n: number } & Load): Promise<void> {
    this.#clock.set(BigInt(ask.now));
    this.#applied = ask.n;
    const held = await loadedBuild(ask, this.#place, this.#send);
    this.#held = held;
    if (held.isRefused) {
      return;
    }
    const send = this.#send;
    const keyed = embeddedTables(held.program.tables);
    const told = toldRecord({
      send: this.#told,
      stepsKept: ask.stepsKept,
      isLibrary: (called) => isOfLibrary(entryPath(keyed.tables, called)),
    });
    this.#record = told;
    this.#run = paceLive(
      keyed,
      {
        natives: stdNatives,
        seed: freshSeed(),
        clock: this.#clock,
        externs: held.externs.externs,
        reports: {
          logs: (records) => send({ kind: 'logged', records: records.map(logTold) }),
          // Its commit tells the same of it, heard by a call or not.
          panicked: () => undefined,
        },
        observer: {
          committed: ({ instance, parent, own, state, waits, calls, open }) =>
            send({
              kind: 'committed',
              instance,
              parent: parent && ranBy(parent),
              own,
              state: contextState(state),
              waits: waits.map((wait) => timeTold(wait)),
              calls,
              open,
            }),
          waiting: (ran, waits) =>
            send({ kind: 'waiting', of: ranBy(ran), waits: waits.map((wait) => timeTold(wait)) }),
          served: (job, life) =>
            send({
              kind: 'served',
              job: jobNamed(job),
              life: life.kind === 'began' ? { kind: 'began', by: life.by.name } : life,
            }),
          delegated: (delegation) => send({ kind: 'delegated', ...delegation }),
          recording: told.recording,
        },
      },
      { code: held.program.code },
      {
        ended: (start, end, returned) =>
          send({ kind: 'ended', start, end: startEnd(end, returned) }),
        logged: (record) => send({ kind: 'logged', records: [logTold(record)] }),
        answered: (answer) => this.#returned(answer),
      },
    );
    await this.#run.drive(() => this.#admit());
  }

  /** A call into a context ended: told, and given to the stand-in that made it, if one did. */
  #returned(answer: Answer): void {
    this.#held?.standIns.returned(answer);
    this.#send({ kind: 'returned', id: answer.call, end: callEnd(answer) });
  }

  /** Applies the next turn asked, waiting for one when none is: the paced run's admission. */
  async #admit(): Promise<undefined> {
    const run = this.#run;
    if (this.#turns.length === 0) {
      this.#send({ kind: 'quiet', after: this.#applied, running: run?.running ?? [] });
      await new Promise<void>((resolve) => {
        this.#wake = resolve;
      });
      this.#wake = undefined;
    }
    const turn = this.#turns.shift();
    if (turn !== undefined && run !== undefined) {
      this.#applied = turn.n;
      await this.#apply(turn, run);
    }
    return undefined;
  }

  async #apply(turn: Turn, paced: PacedRun): Promise<void> {
    switch (turn.kind) {
      case 'start':
        this.#stopServing?.();
        this.#stopServing = undefined;
        this.#started(turn, paced);
        return;
      case 'call':
        this.#called(turn, paced);
        return;
      case 'settle':
        await this.#held?.externs.settle(turn.call, turn.outcome);
        return;
      case 'fire':
        this.#clock.set(BigInt(turn.now));
        paced.fire(timerFired(turn.timer));
        return;
      case 'time':
        this.#clock.set(BigInt(turn.now));
        return;
      case 'serve':
        this.#stopServing ??= paced.serve(turn.name);
        return;
      default:
    }
  }

  /** Makes the start `turn` asks; one the runtime refuses is that start failed, told as its end. */
  #started(turn: TurnOf<'start'>, paced: PacedRun): void {
    try {
      paced.start(turn.name, { function: turn.function, arguments: argumentsOf(turn.arguments) });
    } catch (error) {
      if (!isRefusal(error)) {
        throw error;
      }
      const end = { kind: 'failed', message: error.message, trace: [] } as const;
      this.#send({ kind: 'ended', start: turn.name, end });
    }
  }

  /**
   * Makes the call `turn` asks into its context, its arguments checked first
   * (build/input-check.ts); unfit, or one the runtime refuses, it ends as why.
   */
  #called(turn: TurnOf<'call'>, paced: PacedRun): void {
    try {
      const unfit = this.#held?.unfit(turn.function, turn.arguments);
      if (unfit !== undefined) {
        throw new Error(unfit);
      }
      const passed = argumentsOf(turn.arguments);
      paced.call(turn.context, {
        id: turn.id,
        start: turn.function,
        arguments: passed,
        ...(turn.makes === true ? { create: true } : {}),
      });
    } catch (error) {
      this.#returned({ call: turn.id, kind: 'panicked', message: thrownMessage(error), trace: '' });
    }
  }
}

type TurnOf<Kind extends Turn['kind']> = Extract<Turn, { kind: Kind }>;

/** The arguments a JSON text holds, as a start and a call take them; refused where it holds none. */
function argumentsOf(json: string): readonly unknown[] {
  const refused = (why: string) => new Refusal('unfitJson', `Arguments are a JSON array: ${why}`);
  let passed: unknown;
  try {
    passed = decodeJson(json, undefined, 'exact');
  } catch (error) {
    throw refused(thrownMessage(error));
  }
  if (!Array.isArray(passed)) {
    throw refused('this is none.');
  }
  return passed;
}

/**
 * Runs a runner on `channel`, importing the program's module and each host module through
 * `imported`: the platform's own, unless its shell brings the host modules itself, as a page's
 * bundle does. `scratch`: the folder each of its stand-ins keeps files in, by the stand-in's
 * place among them, where its shell has a disk.
 */
export function runner(
  { send, receive }: Channel<Told, Ask>,
  imported: ModuleImport = platformImport,
  scratch?: (place: number) => string,
): void {
  const loop = new RunnerLoop(send, { imported, scratch });
  receive((ask) => loop.asked(ask));
}
