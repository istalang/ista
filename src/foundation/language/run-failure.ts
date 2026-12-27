/**
 * How a run fails, as the language defines its outcomes (§12 panics, §14 fuel, §5.1 a build-time
 * run's refused capabilities): the one shape every layer reads, so the checker's constant evaluator
 * (compiler/checker, design orm-foundations §4) and the runtime's live start share it without
 * importing each other. A failure is a variant of its own per meaning, never a panic message to
 * match: running out of fuel and a refused capability are no panics.
 */

/**
 * A capability a build-time run is refused (§5.1): the clock, randomness, the log, the host, and
 * the name of the instance running, which a build has none of.
 */
export type RefusedCapability = 'clock' | 'random' | 'log' | 'host' | 'instance';

/** How a run ended without a value, with the trace of where it stood. */
export type RunFailure =
  | { readonly kind: 'panicked'; readonly message: string; readonly trace: string }
  | { readonly kind: 'refused'; readonly capability: RefusedCapability; readonly trace: string }
  | { readonly kind: 'outOfFuel'; readonly trace: string };

/**
 * Why the build has no value where it computed one (§5.1): its run failed; what the run gave
 * can't be kept as data, such as a lambda the run made, whose code lives in the run alone; or its
 * code reaches, `through` these calls, what no build can use, so nothing ran (§5.5): a function
 * its annotation says so of (`marked`), or a host's extern.
 */
export type ConstantFailure =
  | RunFailure
  | { readonly kind: 'unconvertible'; readonly what: string }
  | {
      readonly kind: 'neverRun';
      readonly reached: string;
      readonly why: 'marked' | 'host';
      readonly through: readonly string[];
    };
