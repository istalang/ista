/**
 * One stream of the record (../../../observer/record.ts): what outlives the runs telling it. An
 * instance's durable runs follow each other, each read back from the last commit, so the count of
 * events, the frames of the calls a snapshot keeps and what each future is of are the stream's, not
 * a run's.
 *
 * Each run of the instance writes into its stream (../../../host/entries/recordings.ts) through a
 * `Recorder` of its own (recorder.ts). Only this module reads or writes a stream's state: a
 * recorder asks by verbs.
 *
 * A live run serving a delegated job tells what the job runs into the job's stream, another of
 * these (recorder.ts `serves`), so a frame says which stream it is of (`FrameNote.stream`); the
 * run's async calls are all found in its own stream (`frameOf`), whichever each is told into.
 */

import type { RecordEvent } from '../../../observer/record.ts';

/** A call running, as the stream knows it. */
export interface FrameNote {
  /** The stream it is told into, where its `id` counts. */
  readonly stream: Recording;
  /**
   * The stream what it calls is told into, where that is another than its own: a job's, of the
   * call that began the job; one nobody hears (`unheard`) where no one listens to that job, whose
   * code is then in no record, never in the run's own.
   */
  serves: Recording | undefined;
  readonly id: number;
  readonly function: number;
  readonly parent: FrameNote | undefined;
  /**
   * Whether a line of it is where a future is said to be made: code of the program's own packages,
   * told by its statements. The std's passes on what the language made for whoever called it.
   */
  readonly makes: boolean;
  /**
   * Whether it is of the loop serving the program's jobs (runtime.ista `_serve`): that call or
   * one of the std's it led to, the runtime's work for a context, told in no stream.
   */
  readonly serving: boolean;
  /** Whether it is an async call's: it runs on after its caller, under whoever resumes it. */
  isAsync: boolean;
  /** Where its `call` stands in the stream; none while untold. */
  toldAt: number | undefined;
  /** Running or parked, or ended: returned, stopped or left by a panic. */
  ended: boolean;
}

/** Ends every frame from `from` up to `until`, itself left alone, as left with no return. */
export function unwind(from: FrameNote | undefined, until: FrameNote | undefined): void {
  for (let each = from; each !== undefined && each !== until; each = each.parent) {
    unwound(each);
  }
}

/** Ends `frame` as left with no return, told where it was told at all. */
export function unwound(frame: FrameNote): void {
  if (frame.ended) {
    return;
  }
  frame.ended = true;
  if (frame.toldAt !== undefined) {
    frame.stream.tell({ kind: 'unwound', frame: frame.id });
  }
}

/** Whether some caller of `frame` was told and runs. */
export function isUnderTold({ parent }: FrameNote): boolean {
  let caller = parent;
  while (caller !== undefined && (caller.toldAt === undefined || caller.ended)) {
    caller = caller.parent;
  }
  return caller !== undefined;
}

/**
 * The call an author wrote that `frame` runs under: the std's one under a frame of the program's
 * own packages; none where the author's own code is `frame`, or where that call is not told.
 */
export function writtenOver(frame: FrameNote | undefined): FrameNote | undefined {
  let written = frame;
  while (written?.parent?.makes === false) {
    written = written.parent;
  }
  return written?.makes === false && written.toldAt !== undefined && !written.ended
    ? written
    : undefined;
}

export class Recording {
  readonly #listener: (event: RecordEvent) => void;
  /** Whether its runs are durable ones, each read back from the last commit where one fails. */
  readonly #durable: boolean;
  /** How many events were told, and how many as the instance last committed. */
  #told = 0;
  #saved = 0;
  #frames = 0;
  #savedFrames = 0;
  /** The frames of async calls by their execution's id, which a snapshot keeps. */
  readonly #calls = new Map<number, FrameNote>();
  /** The async calls ended since the instance last committed, which a run read back runs again. */
  #endedSinceSave: number[] = [];

  constructor(listener: (event: RecordEvent) => void, durable: boolean) {
    this.#listener = listener;
    this.#durable = durable;
  }

  /** `frame` is the async call running as `execution`. */
  began(execution: number, frame: FrameNote): void {
    frame.isAsync = true;
    this.#calls.set(execution, frame);
  }

  /** The frame of the async call running as `execution`. */
  frameOf(execution: number): FrameNote | undefined {
    return this.#calls.get(execution);
  }

  /** How many events the stream was told, those a run read back took away not counted. */
  get told(): number {
    return this.#told;
  }

  /** Tells `event`, the stream's next; where it stands in the stream. */
  tell(event: RecordEvent): number {
    this.#told += 1;
    this.#listener(event);
    return this.#told - 1;
  }

  /** A frame of `function` called by `parent`, untold yet. */
  frame(
    called: number,
    parent: FrameNote | undefined,
    { makes, serving }: Pick<FrameNote, 'makes' | 'serving'>,
  ): FrameNote {
    this.#frames += 1;
    return {
      stream: this,
      serves: undefined,
      id: this.#frames - 1,
      function: called,
      parent,
      makes,
      serving,
      isAsync: false,
      toldAt: undefined,
      ended: false,
    };
  }

  /**
   * The async call running as `execution` ended. One of a durable run stays until the instance
   * commits, since a run read back from before its end runs it again in the same frame.
   */
  ended(execution: number): void {
    if (this.#durable) {
      this.#endedSinceSave.push(execution);
    } else {
      this.#calls.delete(execution);
    }
  }

  /** The instance committed: what was told so far happened. */
  saved(): void {
    this.#saved = this.#told;
    this.#savedFrames = this.#frames;
    for (const execution of this.#endedSinceSave.splice(0)) {
      this.#calls.delete(execution);
    }
  }

  /**
   * A run read back from the last commit takes over: what was told since never happened, the
   * frames begun since with it, and a frame told or ended since is untold or running again.
   */
  readBack(): void {
    this.#endedSinceSave = [];
    for (const [execution, frame] of this.#calls) {
      if (frame.id >= this.#savedFrames) {
        this.#calls.delete(execution);
      } else {
        frame.ended = false;
        frame.toldAt = (frame.toldAt ?? this.#saved) < this.#saved ? frame.toldAt : undefined;
      }
    }
    // Of a stream told nothing yet nothing is taken away.
    if (this.#told > 0) {
      this.#told = this.#saved;
      this.tell({ kind: 'restored', kept: this.#saved });
    }
  }
}

/** A stream nobody listens to: what is told into it is in no record. */
export const unheard = (): Recording => new Recording(() => undefined, false);
