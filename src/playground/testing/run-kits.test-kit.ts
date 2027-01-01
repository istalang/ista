/**
 * `@istalang/ista/playground/testing/run`: what a test of a real run uses, outside the package as
 * inside it: a program built from its text, a session holding the build with a runner in the
 * test's own thread, and the wait for its view to stand some way. Beside `./testing`, which is a
 * plug-in's entry, with no run (entry.ts): a plug-in's test of its panel needs none of this, and a
 * test of a page's example or of the frame over what really ran needs all of it.
 *
 * - **Made for tests, of any runner:** nothing here imports one; a session closed after each test
 *   is closed by the hook its test passes in (`closedAfterEach`).
 * - It names units of several kits, so it is a barrel of the package's (biome.jsonc), and nothing
 *   inside the package imports through it: a test beside a kit imports the kit.
 */

// A stream's record as a session keeps it, for a test that reads one whole from what a runner tells.
export { StreamSteps } from '../record/stream-steps.ts';
export { filedTextModules } from '../runner/filed-text-modules.test-kit.ts';
export { pairedRunner } from '../runner/paired-runner.test-kit.ts';
export { closedAfterEach } from '../session/record/statement-record.test-kit.ts';
export { nameOf, type SessionTested, sessionTest } from '../session/session.test-kit.ts';
// Programs drawn at random, and a session that says the line of each place, for what steps them.
export { steppedProgramOf } from '../session/stepped-programs.test-kit.ts';
export { placeNamed, session as steppedSession } from '../session/stepping.test-kit.ts';
export { buildOf, linkedKit, program } from './program-build.test-kit.ts';
export { stood, type Waited } from './stood.ts';
