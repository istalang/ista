/**
 * One stream of the record (events.ts): what outlives the runs telling it. An instance's durable
 * runs follow each other, each read back from the last commit, so the count of events, the frames
 * of the calls a snapshot keeps and what each future is of are the stream's, not a run's.
 *
 * Whoever asks for a record makes one per stream and listens; the run is handed it
 * (`RunSeams.recording`) and writes through a `Recorder` of its own (recorder.ts).
 */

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

export class Recording {
  readonly #listener: (event: RecordEvent) => void;
  /** How many events were told, and how many as the instance last committed. */
  #told = 0;
  #saved = 0;
  #frames = 0;
  #savedFrames = 0;
  /** The frames of async calls by their execution's id, which a snapshot keeps. */
  readonly calls = new Map<number, FrameNote>();
  /** What each future is of, by its id, as the run said making it. */
  readonly futures = new Map<number, FutureOf>();

  constructor(listener: (event: RecordEvent) => void) {
    this.#listener = listener;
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

  /** The instance committed: what was told so far happened. */
  saved(): void {
    this.#saved = this.#told;
    this.#savedFrames = this.#frames;
  }

  /**
   * A run read back from the last commit takes over: what was told since never happened, the
   * frames begun since with it, and a frame told since is untold again.
   */
  readBack(): void {
    if (this.#told === 0) {
      return;
    }
    for (const [execution, frame] of this.calls) {
      if (frame.id >= this.#savedFrames) {
        this.calls.delete(execution);
      } else if (frame.toldAt !== undefined && frame.toldAt >= this.#saved) {
        frame.toldAt = undefined;
      }
    }
    this.#told = this.#saved;
    this.tell({ kind: 'restored', kept: this.#saved });
  }
}
