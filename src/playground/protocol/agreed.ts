/**
 * What a session and its pages must agree on besides the shapes that cross between them
 * (page-events.ts, page-commands.ts), each read by both sides: the version, and how much of what
 * was told each of them holds, so a page that stayed and one that came back show the same.
 */

/**
 * The version of what crosses between a page and its session, commands and events alike: one more
 * at each change a page or a session of the version before would misread.
 */
export const protocolVersion = 10;

/** How many of the events telling a passing thing (a log line) are held, the latest that many. */
export const passingKept = 10_000;

/**
 * How many of a stand-in's published states are held, the latest that many: what a page reads
 * its state at a place of the run from.
 */
export const standInStatesKept = 32;
