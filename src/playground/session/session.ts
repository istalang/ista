/**
 * A playground's session (docs/arch/playground.md): the builds, the one run, its
 * pacing and its record of events, for whatever pages listen. It knows no environment: its
 * runners, the time and its shell's own commands are given to it, so `ista dev`, a page's worker
 * and a test hold the same one.
 *
 * - **One run at a time, on one runner.** A runner is made as a build is taken and loads it at
 *   once, so the stand-ins show their panels, and what refuses every start is known, before
 *   anything starts. The first start begins the run on it, waiting while it loads, and goes on
 *   in the newest build where one takes its place meanwhile. A run that ended is ended: the next
 *   start is clean, a new runner, as is starting `main` while a run lives.
 * - **A run ends** when it is stopped, when a call is answered with a crash, when `main` panics,
 *   when its runner fails, or by itself once everything started is over and nothing of a
 *   stand-in's holds it open: a command still unanswered, or something waiting for the person. Ending it kills its
 *   runner, the one stop there is; what was told of it stays until the next clean start.
 * - **Contexts go on after the starts return:** once no start runs and a context still does, the
 *   runner is asked to serve them, until the next start.
 * - **A new good build is taken by itself while nothing has run,** and offered otherwise; a
 *   start with no run alive takes the one offered, as nothing of the old one is left to keep.
 * - **A start is made where its function runs** (§17.3): live code as a run of its own, ista code
 *   as a call into a context the call makes, named as a start is. The call's arguments are
 *   checked first, since the call's own end is nobody's answer here: it comes when the function
 *   returns, and one the runtime refuses is told as that context failed.
 * - Each part keeps its own state and tells its own events: the calls (run/calls.ts), the starts
 *   and contexts (run/starts-and-contexts.ts), the pace and the clock (pacing/index.ts), the builds
 *   (builds.ts). This module routes what the runner tells and what a page commands between them.
 */

import { thrownMessage } from '../../foundation/structures/thrown.ts';
import type { BuildMade } from '../build/program-builds.ts';
import type { JsonText } from '../protocol/json-text.ts';
import type { Answered, CommandKind, CommandOf } from '../protocol/page-commands.ts';
import type { EventBody, Hello, RunEnd, SessionEvent } from '../protocol/page-events.ts';
import type { StartedBy } from '../protocol/ran-by.ts';
import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import { Breakpoints, breakpointCommands } from './breakpoints/breakpoints.ts';
import { type BuildHeld, Builds, startKind } from './builds.ts';
import { done, refused } from './commands/command-answers.ts';
import { recordCommands } from './commands/record-commands.ts';
import { type Shell, shellCommands } from './commands/shell-commands.ts';
import { EventLog } from './event-log.ts';
import { Pacing } from './pacing/index.ts';
import type { PaceWatching } from './pacing/pace-watching.ts';
import { stepTo } from './pacing/step-to.ts';
import { ContextCalls } from './run/context-calls.ts';
import { RunKept } from './run/run-kept.ts';
import { type Run, runnerOf, runShown } from './run-state.ts';
import { RunnerLink, type ToldToSession, type Watching } from './runner-link.ts';

/** What a session is given of where it runs. */
export interface SessionSeams extends Watching, PaceWatching {
  /** Its id, another at each making: a page tells a restarted shell by it. */
  readonly id: string;
  /** A new runner. */
  readonly runners: () => RunnerHandle;
  readonly shell?: Shell;
  /** How many steps of each window of a stream's statement record it keeps (run/run-kept.ts, unless said). */
  readonly stepsKept?: number;
}

/** The name of the live run that serves a run's contexts while no start does. */
const servingName = 'playground';

export class Session {
  readonly #seams: SessionSeams;
  readonly #log: EventLog;
  readonly #builds = new Builds();
  readonly #breakpoints = new Breakpoints();
  readonly #pacing: Pacing;
  #kept: RunKept;
  #run: Run = { life: 'none', runner: undefined };
  /** The run's number: another at each clean state. */
  #number = 0;
  readonly #contextCalls = new ContextCalls();
  readonly #panelAttempts = new Map<string, number>();

  constructor(seams: SessionSeams) {
    this.#seams = seams;
    this.#log = new EventLog(seams.id);
    this.#pacing = new Pacing({
      emit: this.#tell,
      kept: () => this.#kept,
      hits: () => this.#breakpoints.cameToIn(this.#kept, () => this.#builds.taken),
      link: () => runnerOf(this.#run),
      paceChanged: () => this.#tellRun(),
      watching: seams,
    });
    this.#kept = this.#newKept();
    this.#clean();
  }

  get id(): string {
    return this.#seams.id;
  }

  /**
   * A shell makes a build, as `make` does: the pages say one is under way until the making ends,
   * however it ends, and `made` hears what it gave, which is given back.
   */
  async building(make: () => BuildMade | Promise<BuildMade>): Promise<BuildMade> {
    const build = await this.#builds.making(make, () => this.#tell(this.#builds.shown()));
    this.made(build);
    return build;
  }

  /** A build was made: taken at once while nothing has run, else offered, or only told. */
  made(build: BuildMade): void {
    this.#builds.made(build);
    this.#breakpoints.follow(this.#builds.newest);
    this.#tell(this.#breakpoints.shown);
    if (build.kind !== 'built' || this.#run.life !== 'none' || !this.#takeNewest()) {
      this.#tell(this.#builds.shown());
    }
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
    this.#letGo(this.#run);
    this.#run = { life: 'none', runner: undefined };
  }

  /** Lets go of `run`: its runner is killed, and all that waits on it settled, a step as left. */
  #letGo(run: Run): void {
    runnerOf(run)?.kill();
    this.#contextCalls.lose();
    this.#pacing.close();
  }

  /** Does `command`, sent for the session `session`. */
  async send<Kind extends CommandKind>(
    session: string,
    command: CommandOf<Kind>,
  ): Promise<Answered<Kind>> {
    if (session !== this.#seams.id) {
      return { kind: 'wrongSession' };
    }
    // A command reaches a session from outside its process too, where no type holds it.
    if (!Object.hasOwn(this.#commands, command.kind)) {
      return refused(`A playground takes no '${String(command.kind)}'.`);
    }
    const handler = this.#commands[command.kind] as (
      command: CommandOf<Kind>,
    ) => Promise<Answered<Kind>> | Answered<Kind>;
    // Whatever a handler throws is its answer, on every transport alike.
    try {
      return await handler(command);
    } catch (error) {
      return refused(thrownMessage(error));
    }
  }

  readonly #commands: {
    readonly [Kind in CommandKind]: (
      command: CommandOf<Kind>,
    ) => Promise<Answered<Kind>> | Answered<Kind>;
  } = {
    start: ({ function: function_, arguments: passed }) => this.#start(function_, passed, 'person'),
    call: (command) => {
      if (this.#run.life !== 'live') {
        return refused('No run lives to call into.');
      }
      return this.#contextCalls.ask(this.#run.runner, command);
    },
    answer: ({ call, outcome }) => {
      const why =
        this.#run.life === 'live'
          ? this.#kept.calls.answeredByPerson(call, outcome)
          : 'No run lives.';
      this.#pacing.pace();
      return why === undefined ? done(undefined) : refused(why);
    },
    play: ({ from }) => this.#paced(() => this.#pacing.play(from)),
    pause: () => this.#paced(() => this.#pacing.pause()),
    step: () => this.#paced(() => this.#pacing.step()),
    stepTo: (asked) => stepTo(asked, this.#pacing),
    clock: ({ move }) => this.#paced(() => this.#pacing.move(move)),
    stop: () => {
      if (runnerOf(this.#run) === undefined) {
        return refused('Nothing runs.');
      }
      this.#ended({ how: 'stopped' });
      return done(undefined);
    },
    takeBuild: () => (this.#takeNewest() ? done(undefined) : refused('No newer build is offered.')),
    tryAgain: () => {
      if (this.#run.life === 'live') {
        return refused('A run lives: stop it first.');
      }
      this.#clean();
      return done(undefined);
    },
    standIn: async ({ id, command }) => {
      const runner = runnerOf(this.#run);
      if (runner === undefined || !this.#kept.hasStandIn(id)) {
        return refused(`No stand-in '${id}' takes commands: its run ended, or none is loaded.`);
      }
      const answer = await runner.command(id, command);
      // A run over but for this command ends now that it is answered.
      const { quiet } = runner;
      if (quiet !== undefined && runnerOf(this.#run) === runner) {
        this.#quiet(quiet.running);
      }
      return answer.kind === 'done' ? done(answer.result) : refused(answer.message);
    },
    ...recordCommands(() => this.#kept),
    ...breakpointCommands(this.#breakpoints, (event) => this.#tell(event)),
    ...shellCommands(() => this.#seams.shell),
  };

  /** Does `change` to the pace and tells the run; refused with what `change` gives, if anything. */
  #paced(change: () => string | undefined): Answered<'play'> {
    const why = change();
    this.#tellRun();
    return why === undefined ? done(undefined) : refused(why);
  }

  async #start(function_: string, passed: JsonText, by: StartedBy): Promise<Answered<'start'>> {
    // Nothing of an ended run is kept by starting in its build: the newest one runs, from now.
    if (this.#run.life !== 'live') {
      this.#takeNewest();
      this.#pacing.begins(this.#seams.realNow());
    }
    const { taken } = this.#builds;
    if (taken === undefined) {
      return refused('No build of the program runs yet.');
    }
    const kind = startKind(taken, this.#kept.checks?.arguments, function_, passed);
    if (kind.refused !== undefined) {
      return refused(kind.refused);
    }
    const isMain = function_ === taken.main;
    if (runnerOf(this.#run) === undefined || (this.#run.life === 'live' && isMain)) {
      this.#clean();
    }
    const runner = runnerOf(this.#run);
    await runner?.loaded;
    const inUse = runnerOf(this.#run);
    if (runner === undefined || inUse === undefined) {
      return refused('The run it was to start in ended first.');
    }
    if (runner !== inUse || (isMain && this.#run.life === 'live')) {
      // What it was decided on stands no more: another build took the place of the one loading,
      // or another start of `main` began the run first. It is decided again.
      return this.#start(function_, passed, by);
    }
    const { refusal } = this.#kept;
    if (refusal !== undefined) {
      return refused(`Nothing was started. ${refusal}`);
    }
    return this.#begin(runner, { ...kind, isMain }, { function: function_, arguments: passed }, by);
  }

  /** Makes `call` a start of the live run on `runner`, which it begins where none lives. */
  #begin(
    runner: RunnerLink,
    { inContext, isMain }: { readonly inContext: boolean; readonly isMain: boolean },
    call: Omit<CommandOf<'start'>, 'kind'>,
    by: StartedBy,
  ): Answered<'start'> {
    const live =
      this.#run.life === 'live'
        ? this.#run
        : { life: 'live' as const, runner, starts: 0, isServing: false };
    live.starts += 1;
    this.#run = live;
    const name = isMain ? 'main' : `${call.function}#${live.starts}`;
    if (inContext) {
      this.#contextCalls.make(runner, { context: name, ...call }, by, this.#kept.standing);
    } else {
      live.isServing = false;
      this.#kept.standing.started(name, call.function);
      runner.turn({ kind: 'start', name, ...call });
    }
    this.#tellRun();
    return done({ ran: inContext ? { context: name } : { start: name } });
  }

  /** Takes the build offered, a clean state on it, and tells it; whether one was. */
  #takeNewest(): boolean {
    if (!this.#builds.take()) {
      return false;
    }
    this.#clean();
    this.#tell(this.#builds.shown());
    return true;
  }

  /** A clean state: a new run number, a new runner loading the build in use, the clock at the real time. */
  #clean(): void {
    this.#letGo(this.#run);
    this.#log.dropRun();
    this.#number += 1;
    this.#kept = this.#newKept();
    const { taken } = this.#builds;
    this.#run = { life: 'none', runner: taken && this.#loading(taken) };
    this.#tellRun();
    this.#pacing.restart(this.#seams.realNow());
    this.#pacing.tell();
  }

  #newKept(): RunKept {
    return new RunKept({
      emit: this.#tell,
      now: () => this.#pacing.now,
      build: this.#builds.taken,
      stepsKept: this.#seams.stepsKept,
    });
  }

  /** A new runner, loading `build`. */
  #loading(build: BuildHeld): RunnerLink {
    const runner: RunnerLink = new RunnerLink(
      this.#seams.runners(),
      this.#seams,
      (told) => this.#heard(runner, told),
      () => this.#tellRun(),
    );
    runner.turn(this.#kept.loading(build, this.#seams.realNow()));
    return runner;
  }

  #heard(runner: RunnerLink, told: ToldToSession): void {
    switch (told.kind) {
      case 'loaded':
        this.#kept.wasLoaded(told);
        this.#tellRun();
        return;
      case 'failed':
        this.#ended({ how: 'failed', message: told.message });
        return;
      case 'requested':
        if (told.request.kind === 'start') {
          this.#startedFor(told.standIn, told.request.function, told.request.arguments);
        } else {
          runner.turn(told.request);
        }
        return;
      case 'returned':
        this.#contextCalls.returned(told.id, told.end);
        return;
      case 'quiet':
        this.#quiet(told.running);
        return;
      default:
        this.#kept.heard(told);
        if (told.kind === 'ended' && told.start === 'main' && told.end.kind === 'failed') {
          this.#mainFailed(told.end);
        }
        this.#pacing.pace();
    }
  }

  /** Makes the start a stand-in's host half asked for; a refusal is told as its own words. */
  async #startedFor(standIn: string, function_: string, passed: JsonText): Promise<void> {
    const answer = await this.#start(function_, passed, { standIn });
    if (answer.kind === 'refused') {
      this.#kept.standInSaid(standIn, `Its start of ${function_} was refused: ${answer.why}`);
    }
  }

  /** `main` failed: the run ends as its panic, unless a crash let through is what failed it. */
  #mainFailed({ message, trace }: { readonly message: string; readonly trace: string }): void {
    if (this.#run.life === 'live' && this.#kept.calls.crashedBy === undefined) {
      this.#ended({ how: 'panicked', start: 'main', message, trace });
    }
  }

  /** The runner is quiet: the run ends if it is over, is served if only contexts go on, and is paced. */
  #quiet(running: readonly string[]): void {
    const run = this.#run;
    if (run.life === 'live') {
      const { crashedBy } = this.#kept.calls;
      if (crashedBy !== undefined) {
        this.#ended({ how: 'crashed', call: crashedBy });
        return;
      }
      const isIdle = running.length === 0;
      if (isIdle && this.#kept.isOver && !run.runner.isCommanding) {
        this.#ended({ how: 'finished' });
        return;
      }
      if (isIdle && !run.isServing && this.#kept.standing.anyContextGoing) {
        // Set going again, the runner is not quiet: the moments wait for what the serving tells.
        run.isServing = true;
        run.runner.turn({ kind: 'serve', name: servingName });
        return;
      }
    }
    // What ran is told first, what waits before what happened (a run that ended told it as it did),
    // and a breakpoint in it stops the run before anything passes.
    this.#pacing.heard();
    this.#kept.moments.tell();
    this.#pacing.cameTo();
    this.#pacing.pace();
  }

  /** The run ended as `end` says: its runner is killed, and what was told of it stays. */
  #ended(end: RunEnd): void {
    const run = this.#run;
    this.#run = { life: 'ended', end };
    this.#kept.ended();
    if (end.how !== 'stopped') {
      this.#pacing.cameTo();
    }
    // Last: a step under way comes to where the run ended before it is left.
    this.#letGo(run);
    this.#tellRun();
  }

  #tellRun(): void {
    const around = { run: this.#number, build: this.#builds.taken?.number };
    const { paused } = this.#pacing;
    this.#tell(runShown(this.#run, { ...around, paused, loaded: this.#kept.loaded }));
  }

  readonly #tell = (event: EventBody): void => this.#log.emit(event);
}
