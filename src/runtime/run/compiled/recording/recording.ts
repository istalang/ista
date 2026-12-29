/**
 * One stream of the record (events.ts): what outlives the runs telling it. An instance's durable
 * runs follow each other, each read back from the last commit, so the count of events, the frames
 * of the calls a snapshot keeps and what each future is of are the stream's, not a run's.
 *
 * Whoever asks for a record gives a listener per stream (`Listening`, a host's
 * `HostBinding.recording`); the stream's state is kept here, by what was asked, and each run of
 * the instance writes into it through a `Recorder` of its own (recorder.ts). Only this module
 * reads or writes that state: a recorder asks by verbs.
 */

import { memo } from '../../../../foundation/structures/memo/index.ts';
import type { FutureOf, RecordEvent } from './events.ts';

/** A call running, as the stream knows it. */
export interface FrameNote {
  readonly id: number;
  readonly function: number;
  readonly parent: FrameNote | undefined;
  /** Whether it is no code of the person's. */
  readonly library: boolean;
  /** Where its `call` stands in the stream; none while untold. */
  toldAt: number | undefined;
  /** Running or parked, or ended: returned, stopped or left by a panic. */
  ended: boolean;
}

/** One stream: an instance's durable runs, or its live one. */
export interface RecordStream {
  readonly name: string;
  readonly durable: boolean;
}

/**
 * Who listens to each stream: asked once per stream, with the stream; no listener, no record of
 * it.
 */
export type Listening = (stream: RecordStream) => ((event: RecordEvent) => void) | undefined;

const streams = new WeakMap<Listening, Map<string, Recording | undefined>>();

/** The recording of `stream` for whoever `listening` says listens to it; none with no listener. */
export function recordingOf(
  listening: Listening | undefined,
  { name, durable }: RecordStream,
): Recording | undefined {
  if (listening === undefined) {
    return undefined;
  }
  const asked = memo(streams, listening, () => new Map<string, Recording | undefined>());
  return memo(asked, `${durable ? 'durable' : 'live'} ${name}`, () => {
    const listener = listening({ name, durable });
    return listener === undefined ? undefined : new Recording(listener, durable);
  });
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
  /** What each future is of, by its id, as the run said making it. */
  readonly #futures = new Map<number, FutureOf>();

  constructor(listener: (event: RecordEvent) => void, durable: boolean) {
    this.#listener = listener;
    this.#durable = durable;
  }

  /** The future with id `future` is `of` something the run knows. */
  noted(future: number, of: FutureOf): void {
    this.#futures.set(future, of);
  }

  /** What the future with id `future` is of, where the run said. */
  futureOf(future: number): FutureOf | undefined {
    return this.#futures.get(future);
  }

  /** `frame` is the async call running as `execution`. */
  began(execution: number, frame: FrameNote): void {
    this.#calls.set(execution, frame);
  }

  /** The frame of the async call running as `execution`. */
  frameOf(execution: number): FrameNote | undefined {
    return this.#calls.get(execution);
  }

  /** Tells `event`, the stream's next; where it stands in the stream. */
  tell(event: RecordEvent): number {
    this.#told += 1;
    this.#listener(event);
    return this.#told - 1;
  }

  /** A frame of `function` called by `parent`, untold yet. */
  frame(called: number, parent: FrameNote | undefined, library: boolean): FrameNote {
    this.#frames += 1;
    return {
      id: this.#frames - 1,
      function: called,
      parent,
      library,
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
    if (this.#told === 0) {
      return;
    }
    this.#endedSinceSave = [];
    for (const [execution, frame] of this.#calls) {
      if (frame.id >= this.#savedFrames) {
        this.#calls.delete(execution);
      } else {
        frame.ended = false;
        frame.toldAt = (frame.toldAt ?? this.#saved) < this.#saved ? frame.toldAt : undefined;
      }
    }
    this.#told = this.#saved;
    this.tell({ kind: 'restored', kept: this.#saved });
  }
}
