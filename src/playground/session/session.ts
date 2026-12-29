/**
 * A playground's session (docs/work/playground/design.md §2, §3): the builds, the one run, its
 * pacing and its record of events, for whatever pages listen. It knows no environment: its
 * runners, the time and its shell's own commands are given to it, so `ista dev`, a page's worker
 * and a test hold the same one.
 *
 * - **One run at a time, on one runner.** A runner is made as a build is taken and loads it at
 *   once, so the stand-ins show their panels, and what refuses every start is known, before
 *   anything starts. The first start begins the run on it. A run that ended is ended: the next
 *   start is clean, a new runner, as is starting `main` while a run lives.
 * - **A run ends** when it is stopped, when a call is answered with a crash, when `main` panics,
 *   when its runner fails, or by itself once everything started is over and nothing of a
 *   stand-in's holds it open: a command still unanswered, or something waiting for the person. Ending it kills its
 *   runner, the one stop there is; what was told of it stays until the next clean start.
 * - **Contexts go on after the starts return:** once no start runs and a context still does, the
 *   runner is asked to serve them, until the next start.
 * - **A new good build is taken by itself while nothing has run,** and offered otherwise.
 * - Each part keeps its own record and tells its own events: the calls (run/calls.ts), the starts
 *   and contexts (run/contexts.ts), the pace and the clock (pacing.ts), the builds (builds.ts).
 *   This module routes what the runner tells and what a page commands between them.
 */

import type { JsonText } from '../protocol/json-text.ts';
import type { Answered, CommandKind, Commands } from '../protocol/page-commands.ts';
import type { EventBody, Hello, RunEnd, SessionEvent } from '../protocol/page-events.ts';
import type { RunnerHandle } from '../protocol/runner-channel.ts';
import type { Told } from '../protocol/runner-told.ts';
import { type BuildHeld, type BuildMade, Builds } from './builds.ts';
import { type CommandOf, done, refused } from './command-answers.ts';
import { EventLog } from './event-log.ts';
import { Pacing } from './pacing.ts';
import { ContextCalls } from './run/context-calls.ts';
import { RunRecord } from './run/run-record.ts';
import { RunnerLink, type Watching } from './runner-link.ts';
import { doneByShell, type RecordReader, readOfRecord, type Shell } from './shell-commands.ts';

/** What a session is given of where it runs. */
export interface SessionSeams extends Watching {
  /** Its id, another at each making: a page tells a restarted shell by it. */
  readonly id: string;
  /** A new runner. */
  readonly runners: () => RunnerHandle;
  readonly shell?: Shell;
  readonly record?: RecordReader;
}

/** A runner as its session holds it: loaded once, which every start waits for. */
interface Runner {
  readonly link: RunnerLink;
  readonly loaded: Promise<void>;
}

/** The name of the live run that serves a run's contexts while no start does. */
const servingName = 'playground';

export class Session {
  readonly #seams: SessionSeams;
  readonly #log: EventLog;
  readonly #builds = new Builds();
  readonly #pacing: Pacing;
  #record: RunRecord;
  #runner: Runner | undefined;
  #run = 0;
  #life: 'none' | 'live' | 'ended' = 'none';
  #end: RunEnd | undefined;
  #starts = 0;
  #isServing = false;
  /** The call a crash was let through to, which ends the run once the program has it. */
  #crashed: number | undefined;
  readonly #contextCalls = new ContextCalls();
  readonly #panelAttempts = new Map<string, number>();

  constructor(seams: SessionSeams) {
    this.#seams = seams;
    this.#log = new EventLog(seams.id);
    this.#pacing = new Pacing({
      emit: this.#tell,
      calls: () => this.#record.calls,
      link: () => (this.#life === 'ended' ? undefined : this.#runner?.link),
      needsPerson: () => this.#record.needsPerson,
      crashed: (call) => {
        this.#crashed = call;
      },
    });
    this.#record = this.#newRecord();
    this.#clean();
  }

  get id(): string {
    return this.#seams.id;
  }

  /** A build was made: taken at once while nothing has run, else offered, or only told. */
  made(build: BuildMade): void {
    this.#builds.made(build);
    if (build.kind === 'built' && this.#life === 'none' && this.#builds.take()) {
      this.#clean();
    }
    this.#tell(this.#builds.shown());
  }

  /** A panel's file changed: the pages load it again. */
  panelChanged(panel: string): void {
    const attempt = (this.#panelAttempts.get(panel) ?? 0) + 1;
    this.#panelAttempts.set(panel, attempt);
    this.#tell({ kind: 'panel', panel, attempt });
  }

  /** Tells `heard` the events after the id `after`, then each as it comes; what stops it. */
  listen(after: string | undefined, heard: (event: Hello | SessionEvent) => void): () => void {
    return this.#log.listen(after, heard);
  }

  /** Ends the session: its runner is killed, and nothing more is told. */
  close(): void {
    this.#runner?.link.kill();
    this.#runner = undefined;
  }

  /** Does `command`, sent for the session `session`. */
  async send<Kind extends CommandKind>(
    session: string,
    command: CommandOf<Kind>,
  ): Promise<Answered<Kind>> {
    if (session !== this.#seams.id) {
      return { kind: 'wrongSession' };
    }
    const answer = await (
      this.#commands[command.kind] as (
        command: CommandOf<Kind>,
      ) => Promise<Answered<Kind>> | Answered<Kind>
    )(command);
    return answer;
  }

  readonly #commands: {
    readonly [Kind in CommandKind]: (
      command: CommandOf<Kind>,
    ) => Promise<Answered<Kind>> | Answered<Kind>;
  } = {
    start: ({ function: function_, arguments: passed }) => this.#start(function_, passed),
    call: (command) => {
      const runner = this.#life === 'live' ? this.#runner : undefined;
      return runner === undefined
        ? refused('No run lives to call into.')
        : this.#contextCalls.ask(runner.link, command);
    },
    answer: ({ call, outcome }) => {
      const why =
        this.#life === 'live'
          ? this.#record.calls.answeredByPerson(call, outcome)
          : 'No run lives.';
      this.#pacing.pace();
      return why === undefined ? done(undefined) : refused(why);
    },
    play: () =>
      this.#paced(() => {
        this.#pacing.play();
      }),
    pause: () =>
      this.#paced(() => {
        this.#pacing.pause();
      }),
    step: () => this.#paced(() => this.#pacing.step()),
    clock: ({ move }) => this.#paced(() => this.#pacing.moveTo(this.#movedTo(move))),
    stop: () => {
      if (this.#runner === undefined || this.#life === 'ended') {
        return refused('Nothing runs.');
      }
      this.#ended({ how: 'stopped' });
      return done(undefined);
    },
    takeBuild: () => {
      if (!this.#builds.take()) {
        return refused('No newer build is offered.');
      }
      this.#clean();
      this.#tell(this.#builds.shown());
      return done(undefined);
    },
    tryAgain: () => {
      if (this.#life === 'live') {
        return refused('A run lives: stop it first.');
      }
      this.#clean();
      return done(undefined);
    },
    standIn: async ({ id, command }) => {
      const runner = this.#life === 'ended' ? undefined : this.#runner;
      if (runner === undefined || !this.#record.hasStandIn(id)) {
        return refused(`No stand-in '${id}' takes commands: its run ended, or none is loaded.`);
      }
      const answer = await runner.link.command(id, command);
      // A run over but for this command ends now that it is answered.
      const { quiet } = runner.link;
      if (quiet !== undefined && runner === this.#runner && this.#life === 'live') {
        this.#quiet(runner, quiet.running);
      }
      return answer.kind === 'done' ? done(answer.result) : refused(answer.message);
    },
    steps: (command) => readOfRecord(this.#seams.record, command),
    variables: (command) => readOfRecord(this.#seams.record, command),
    build: (command) => doneByShell(this.#seams.shell, command),
    example: (command) => doneByShell(this.#seams.shell, command),
    source: (command) => doneByShell(this.#seams.shell, command),
  };

  /** The time `move` moves the clock to. */
  #movedTo(move: Commands['clock']['command']['move']): number {
    if ('timer' in move) {
      return move.timer.at;
    }
    return 'to' in move ? move.to : this.#pacing.now + move.by;
  }

  /** Does `change` to the pace and tells the run; refused with what `change` gives, if anything. */
  #paced(change: () => string | undefined): Answered<'play'> {
    const why = change();
    this.#tellRun();
    return why === undefined ? done(undefined) : refused(why);
  }

  async #start(function_: string, passed: JsonText): Promise<Answered<'start'>> {
    const { taken } = this.#builds;
    if (taken === undefined) {
      return refused('No build of the program runs yet.');
    }
    if (!taken.interface.starts.some(({ key }) => key === function_)) {
      return refused(`The program has no start keyed '${function_}'.`);
    }
    const isMain = function_ === taken.main;
    if (this.#life === 'ended' || (this.#life === 'live' && isMain) || this.#runner === undefined) {
      this.#clean();
    }
    const runner = this.#runner;
    await runner?.loaded;
    if (runner === undefined || runner !== this.#runner || this.#life === 'ended') {
      return refused('The run it was to start in ended first.');
    }
    const { refusal } = this.#record;
    if (refusal !== undefined) {
      return refused(`Nothing was started. ${refusal}`);
    }
    this.#starts += 1;
    const name = isMain ? 'main' : `${function_}#${this.#starts}`;
    this.#life = 'live';
    this.#isServing = false;
    this.#record.contexts.started(name, function_);
    runner.link.turn({ kind: 'start', name, function: function_, arguments: passed });
    this.#tellRun();
    return done({ name });
  }

  /** A clean state: a new run number, a new runner loading the build in use, the clock at the real time. */
  #clean(): void {
    this.#runner?.link.kill();
    this.#contextCalls.lose();
    this.#log.dropRun();
    this.#run += 1;
    this.#life = 'none';
    this.#end = undefined;
    this.#starts = 0;
    this.#isServing = false;
    this.#crashed = undefined;
    this.#runner = undefined;
    this.#record = this.#newRecord();
    const { taken } = this.#builds;
    const now = this.#seams.realNow();
    if (taken !== undefined) {
      this.#runner = this.#loading(taken);
    }
    this.#tellRun();
    this.#pacing.restart(now);
    this.#pacing.tell();
  }

  #newRecord(): RunRecord {
    return new RunRecord({
      emit: this.#tell,
      now: () => this.#pacing.now,
      build: this.#builds.taken,
    });
  }

  /** A new runner, loading `build`. */
  #loading(build: BuildHeld): Runner {
    let loaded: () => void = () => undefined;
    const runner: Runner = {
      link: new RunnerLink(
        this.#seams.runners(),
        this.#seams,
        (told) => {
          if (this.#runner === runner) {
            this.#heard(runner, told, loaded);
          }
        },
        () => this.#tellRun(),
      ),
      loaded: new Promise((resolve) => {
        loaded = resolve;
      }),
    };
    const { module, interface: described, hosts } = build;
    const now = BigInt(this.#seams.realNow());
    runner.link.turn({ kind: 'load', program: module, interface: described, hosts, now });
    return runner;
  }

  #heard(runner: Runner, told: Told, loaded: () => void): void {
    switch (told.kind) {
      case 'pong':
      case 'commanded':
        // The link's own (runner-link.ts).
        return;
      case 'loaded':
        this.#record.wasLoaded(told);
        this.#tellRun();
        loaded();
        return;
      case 'failed':
        this.#ended({ how: 'failed', message: told.message });
        loaded();
        return;
      case 'requested':
        if (told.request.kind === 'start') {
          this.#start(told.request.function, told.request.arguments).catch(() => undefined);
        } else {
          runner.link.turn(told.request);
        }
        return;
      case 'returned':
        this.#contextCalls.returned(told.id, told.end);
        return;
      case 'quiet':
        this.#quiet(runner, told.running);
        return;
      default:
        this.#record.heard(told);
        if (told.kind === 'ended' && told.start === 'main' && told.end.kind === 'failed') {
          this.#mainFailed(told.end);
        }
        this.#pacing.pace();
    }
  }

  /** `main` failed: the run ends as its panic, unless a crash let through is what failed it. */
  #mainFailed({ message, trace }: { readonly message: string; readonly trace: string }): void {
    if (this.#crashed === undefined) {
      this.#ended({ how: 'panicked', start: 'main', message, trace });
    }
  }

  /** The runner is quiet: the run ends if it is over, is served if only contexts go on, and is paced. */
  #quiet(runner: Runner, running: readonly string[]): void {
    if (this.#life === 'live') {
      if (this.#crashed !== undefined) {
        this.#ended({ how: 'crashed', call: this.#crashed });
        return;
      }
      const isOver = running.length === 0 && this.#record.isOver && !runner.link.isCommanding;
      if (isOver) {
        this.#ended({ how: 'finished' });
        return;
      }
      if (running.length === 0 && !this.#isServing && this.#record.contexts.anyContextGoing) {
        this.#isServing = true;
        runner.link.turn({ kind: 'serve', name: servingName });
        return;
      }
    }
    this.#pacing.pace();
  }

  /** The run ended as `end` says: its runner is killed, and what was told of it stays. */
  #ended(end: RunEnd): void {
    this.#life = 'ended';
    this.#end = end;
    this.#runner?.link.kill();
    this.#contextCalls.lose();
    this.#tellRun();
  }

  #tellRun(): void {
    const { unanswered = [], refusals = [] } = this.#record.loaded ?? {};
    const isRefused = unanswered.length + refusals.length > 0;
    const busySince = this.#life === 'ended' ? undefined : this.#runner?.link.busySince;
    this.#tell({
      kind: 'run',
      run: this.#run,
      life: this.#life,
      paused: this.#pacing.paused,
      build: this.#builds.taken?.number,
      ...(this.#end === undefined ? {} : { end: this.#end }),
      ...(isRefused ? { refused: { unanswered, refusals } } : {}),
      ...(busySince === undefined ? {} : { busySince }),
    });
  }

  readonly #tell = (event: EventBody): void => this.#log.emit(event);
}
