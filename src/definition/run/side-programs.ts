/**
 * A side program (docs/arch/architecture.md, Build-time execution): compiled code the build runs
 * beside the program it builds, never into it, as the interface's leaves are written. Lowering
 * makes one (compiler/lowering/synthesized/side-programs/side-calls.ts), the runtime runs it
 * (runtime/host/side-program.ts), and a composition root hands the one to the other, so the
 * compiler reaches no runtime.
 */

import type { Definition } from '../tables/index.ts';
import type { LiveEnd } from './live-ends.ts';
import type { WrittenSlots } from './written-functions.ts';

/** What a side program's start may spend unless an app says more (§14, §17.3): about a second. */
export const defaultSideFuel = 50_000_000;

/**
 * A side program: its Definition, the key of each start it runs, in order, and, where the build's
 * other side programs hold entries of it too, where each such entry's function is kept once
 * written (written-functions.ts).
 */
export interface SideProgram {
  readonly definition: Definition;
  readonly keys: readonly string[];
  readonly written?: WrittenSlots | undefined;
}

/**
 * How a start of a side program ended, and whether its run printed a trace (§12): an `Error` it
 * made, whose `trace` fills itself in, or its failure's. A trace names lines of the program's
 * source, so such an end stands for the program where its code is; any other stands for it wherever
 * its code moves.
 */
export interface SideEnd {
  readonly end: LiveEnd;
  readonly traced: boolean;
}

/**
 * What runs side programs: each start of one, each ending on its own, now. A side call is simple
 * code (the checker refuses a marked callee), so it returns at once, and the checker runs it while
 * it checks, which is synchronous.
 */
export interface SideProgramRunner {
  readonly run: (program: SideProgram) => readonly SideEnd[];
}
